# Ardor Hub 0.3 alpha

Independent Windows RGB utility for ARDOR GAMING and ZET GAMING peripherals. No vendor affiliation.

- **Immortality Pro Wireless** via 25A7:FA7C receiver only. All seven OEM modes were read on hardware. The 0.2 WebHID prototype wrote steady RGB on hardware. Mode changes and slider writes have only been tested with simulated devices. Native Tauri support awaits hardware validation.
- **Phantom PRO V2** and **ZET GAMING Blade PRO** are diagnostic-only. No lighting commands are sent to them.
- **ASUS Aura Sync** imports a shared static color from the active effects in `LightingService/script/LastScript.xml`. Automatic import uses the legacy `LastProfile.xml` only when the script is absent. Reading the mouse preserves an explicitly selected color.

Open ArdorHub.html from the portable package in desktop Chrome or Edge. For automatic ASUS profile reads use Node 24 and start.cmd. From source run npm ci, npm test, npm run build, then npm start. For the desktop build install the [Windows prerequisites](https://v2.tauri.app/start/prerequisites/), then run npm run desktop or npm run installer.

The interface is in Russian. Check the physical model because USB IDs can be shared. Set the physical switch to lighting on. Select Immortality and use “Подключить мышь” to load the profile. Verify the current mode. Choose steady, breathing, flow, neon, running, color breathing or off. Slider percentages show relative position between measured endpoints. Intermediate values are experimental.

Steady and breathing support a color picker and “Взять цвет” to import a static ASUS color. Other modes preserve stored RGB. “Отменить изменения” discards pending edits and stops following Aura without writing. “Применить” asks for model confirmation on the first write per connection. Subsequent clicks write immediately. Each write rechecks the original profile and verifies the result. Aura updates only affect the editor.

“Ледяной пульс” (Ice Pulse) selects a cyan breathing preset. Preview timing is approximate. Apply once to let the mouse run its built-in effect without streaming frames.

Keep the vendor tool closed. Never loop writes. On a verification failure stop and restore your original settings with the vendor utility. No firmware or real-time streaming support. See [protocol notes](protocol.md).
