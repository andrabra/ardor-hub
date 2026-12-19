# Ardor Hub 0.3 alpha

Independent Windows RGB utility for ARDOR GAMING and ZET GAMING peripherals. No vendor affiliation.

- **Immortality Pro Wireless** via 25A7:FA7C receiver only. Static RGB read and one-shot write, tested on hardware in the 0.2 WebHID prototype. Version 0.3 has mock tests. Native Tauri support awaits hardware validation.
- **Phantom PRO V2** and **ZET GAMING Blade PRO** are diagnostic-only. No lighting commands are sent to them.
- **ASUS Aura Sync** imports a saved static group color, not live lighting frames.

Open ArdorHub.html from the portable package in desktop Chrome or Edge. For automatic ASUS profile reads use Node 24 and start.cmd. From source run npm ci, npm test, npm run build, then npm start. For the desktop build install the [Windows prerequisites](https://v2.tauri.app/start/prerequisites/), then run npm run desktop or npm run installer.

The interface is in Russian. Select Immortality, use “Подключить и прочитать” to read the profile. Check the physical model, steady mode 02 and current color. Shared USB IDs exist. Select a color or “Взять цвет” to copy the ASUS color. Type the existing six-digit mouse HEX without #. “Записать цвет…” stages a change. “Подтверждаю запись” writes the persistent profile once.

Keep the vendor tool closed. Never loop writes. On a verification failure stop and restore your original settings with the vendor utility. No firmware or real-time streaming support. See [protocol notes](protocol.md).
