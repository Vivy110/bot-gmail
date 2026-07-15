const readline = require('readline');
const fs = require('fs');
const path = require('path');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

const ask = (q) => new Promise(r => rl.question(q, a => r(a.trim())));

async function main() {
  console.log('========== SETUP BOT GMAIL (VERCEL) ==========\n');

  console.log('Gunakan App Password Gmail (bukan password login biasa).');
  console.log('Cara: Google Account > Security > 2-Step Verification > App Passwords\n');

  const user = await ask('Email Gmail: ');
  const pass = await ask('App Password: ');

  console.log('\nMasukkan alamat penerima (pisahkan dengan koma jika banyak)');
  const recipients = await ask('Penerima: ');

  const subject = await ask('Subject email: ');

  console.log('\nMasukkan isi email (ketik SELESAI di baris baru untuk selesai):');
  const lines = [];
  while (true) {
    const line = await ask('');
    if (line === 'SELESAI') break;
    lines.push(line);
  }
  const body = lines.join('\n');

  console.log('\nMasukkan URL file lampiran (kosongkan jika tidak ada):');
  console.log('Tips: upload file ke Google Drive lalu buat link public, atau hosting file di mana saja.');
  const attachmentUrl = await ask('URL Lampiran: ');

  const envContent = [
    `GMAIL_USER=${user}`,
    `GMAIL_APP_PASS=${pass}`,
    `RECIPIENTS=${recipients}`,
    `EMAIL_SUBJECT=${subject}`,
    `EMAIL_BODY=${body}`
  ];

  if (attachmentUrl) {
    envContent.push(`ATTACHMENT_URL=${attachmentUrl}`);
  }

  const envPath = path.join(__dirname, '.env');
  fs.writeFileSync(envPath, envContent.join('\n'));
  console.log(`\n✓ Konfigurasi disimpan di .env`);
  console.log('  JANGAN commit .env ke GitHub!\n');

  // Now ask about schedule for vercel.json
  console.log('========== PILIH JADWAL (VERCEL CRON) ==========');
  console.log('1. Setiap 1 jam');
  console.log('2. Setiap 2 jam');
  console.log('3. Setiap 5 jam');
  const pilihan = await ask('\nPilih [1-3]: ');

  const cronMap = { '1': '0 * * * *', '2': '0 */2 * * *', '3': '0 */5 * * *' };
  const labelMap = { '1': '1 jam', '2': '2 jam', '3': '5 jam' };
  const cron = cronMap[pilihan] || '0 * * * *';
  const label = labelMap[pilihan] || '1 jam';

  const vercelConfig = {
    functions: {
      'api/send.js': {
        maxDuration: 30
      }
    },
    crons: [
      {
        path: '/api/send',
        schedule: cron
      }
    ]
  };

  fs.writeFileSync(
    path.join(__dirname, 'vercel.json'),
    JSON.stringify(vercelConfig, null, 2)
  );
  console.log(`✓ vercel.json dibuat dengan jadwal setiap ${label}\n`);

  console.log('========== CARA DEPLOY ==========');
  console.log('1. Install Vercel CLI: npm i -g vercel');
  console.log('2. Login:          vercel login');
  console.log('3. Deploy:         vercel --env GMAIL_USER="..." --env GMAIL_APP_PASS="..." ...');
  console.log('   (atau set Environment Variables di dashboard Vercel)');
  console.log('\nIsi .env sudah jadi — salin semua variabel ke Vercel Dashboard > Settings > Environment Variables.\n');

  rl.close();
}

main().catch(err => {
  console.error('Error:', err.message);
  rl.close();
});
