# Taste (Continuously Learned by [CommandCode][cmd])

[cmd]: https://commandcode.ai/

# vercel
- For this project: Set environment variables permanently via `vercel env add` rather than inline `-e` flags, because `vercel deploy --prod --yes` without `-e` wipes all previously set env vars. Confidence: 0.85
- `web_fetch` only reads raw HTML — it does not execute client-side JavaScript. Dashboard pages that rely on JS to populate data will appear broken in web_fetch but work fine in a real browser. Confidence: 0.75

