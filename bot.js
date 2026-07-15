const nodemailer = require('nodemailer');
const schedule = require('node-schedule');
const readline = require('readline');
const fs = require('fs');
const path = require('path');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function ask(question) {
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      resolve(answer.trim());
    });
  });
}

async function kirimEmail(transporter, recipients, subject, body, filePath) {
  const attachments = [];
  if (filePath && fs.existsSync(filePath)) {
    attachments.push({
      filename: path.basename(filePath),
      path: filePath
    });
  }

  const mailOptions = {
    from: transporter.options.auth.user,
    to: recipients.join(', '),
    subject: subject,
    text: body,
    attachments: attachments
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log(`[${new Date().toLocaleString()}] Email terkirim ke: ${recipients.join(', ')}`);
    console.log(`  Message ID: ${info.messageId}`);
    return true;
  } catch (err) {
    console.error(`[${new Date().toLocaleString()}] Gagal kirim: ${err.message}`);
    return false;
  }
}

async function main() {
  console.log('========== BOT GMAIL ==========\n');

  // ===== STEP 1: LOGIN GMAIL =====
  console.log('[1/5] LOGIN GMAIL');
  console.log('Gunakan App Password, bukan password biasa.');
  console.log('Cara dapatkan: Google Account > Security > 2-Step Verification > App Passwords\n');
  
  const email = await ask('Email Gmail: ');
  const password = await ask('App Password: ');

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: email,
      pass: password
    }
  });

  // Verifikasi login
  try {
    await transporter.verify();
    console.log('✓ Login berhasil!\n');
  } catch (err) {
    console.error('✗ Login gagal. Periksa email & app password.');
    console.error(`  Error: ${err.message}`);
    rl.close();
    return;
  }

  // ===== STEP 2: ISI PENERIMA =====
  console.log('[2/5] ISI PENERIMA');
  console.log('Masukkan alamat email penerima (pisahkan dengan koma)');
  const recipientsInput = await ask('Penerima: ');
  const recipients = recipientsInput.split(',').map(e => e.trim()).filter(e => e);
  
  if (recipients.length === 0) {
    console.log('✗ Tidak ada penerima. Bot berhenti.');
    rl.close();
    return;
  }
  console.log(`✓ ${recipients.length} penerima: ${recipients.join(', ')}\n`);

  // ===== STEP 3: ISI SUBJECT =====
  console.log('[3/5] ISI SUBJECT');
  const subject = await ask('Subject: ');
  console.log(`✓ Subject: ${subject}\n`);

  // ===== STEP 4: ISI EMAIL =====
  console.log('[4/5] ISI EMAIL');
  console.log('Masukkan isi pesan (ketik "SELESAI" di baris baru untuk mengakhiri):');
  const lines = [];
  while (true) {
    const line = await ask('');
    if (line === 'SELESAI') break;
    lines.push(line);
  }
  const body = lines.join('\n');
  console.log('✓ Isi email disimpan.\n');

  // ===== STEP 5: LAMPIRKAN FILE =====
  console.log('[5/5] LAMPIRKAN FILE');
  console.log('Masukkan path file (kosongkan jika tidak ada):');
  
  const fileInput = await ask('Path file: ');
  let filePath = '';
  let fileName = '';
  
  if (fileInput) {
    if (fs.existsSync(fileInput)) {
      filePath = fileInput;
      fileName = path.basename(fileInput);
      console.log(`✓ File ditemukan: ${fileName}\n`);
    } else {
      console.log(`✗ File tidak ditemukan di: ${fileInput}`);
      console.log('  Lanjut tanpa lampiran.\n');
    }
  } else {
    console.log('Tidak ada lampiran.\n');
  }

  // ===== SCHEDULE =====
  console.log('========== JADWAL KIRIM ==========');
  console.log('1. Kirim sekarang');
  console.log('2. Kirim setiap 1 jam');
  console.log('3. Kirim setiap 2 jam');
  console.log('4. Kirim setiap 5 jam');
  
  const pilihan = await ask('\nPilih [1-4]: ');

  switch (pilihan) {
    case '1':
      console.log('\nMengirim email sekarang...');
      await kirimEmail(transporter, recipients, subject, body, filePath);
      console.log('Selesai.');
      rl.close();
      break;

    case '2': {
      const job = schedule.scheduleJob('0 * * * *', async () => {
        await kirimEmail(transporter, recipients, subject, body, filePath);
      });
      console.log(`\n✓ Email akan dikirim SETIAP 1 JAM ke ${recipients.length} penerima.`);
      console.log('  Tekan Ctrl+C untuk berhenti.\n');
      break;
    }

    case '3': {
      const job = schedule.scheduleJob('0 */2 * * *', async () => {
        await kirimEmail(transporter, recipients, subject, body, filePath);
      });
      console.log(`\n✓ Email akan dikirim SETIAP 2 JAM ke ${recipients.length} penerima.`);
      console.log('  Tekan Ctrl+C untuk berhenti.\n');
      break;
    }

    case '4': {
      const job = schedule.scheduleJob('0 */5 * * *', async () => {
        await kirimEmail(transporter, recipients, subject, body, filePath);
      });
      console.log(`\n✓ Email akan dikirim SETIAP 5 JAM ke ${recipients.length} penerima.`);
      console.log('  Tekan Ctrl+C untuk berhenti.\n');
      break;
    }

    default:
      console.log('Pilihan tidak valid. Bot berhenti.');
      rl.close();
  }
}

main().catch(err => {
  console.error('Error:', err.message);
  rl.close();
});
