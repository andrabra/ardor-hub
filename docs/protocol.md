# Immortality Pro Wireless · 2.4 GHz

This is an experimental independent implementation. Reference for the JM03 packet family and address map: [VitaminDB/ardor-mouse](https://github.com/VitaminDB/ardor-mouse#protocol). The Edge Air Ultra shares IDs. The actual Immortality profile differs. Never infer compatibility from an ID alone.

| Field | Observation |
| --- | --- |
| VID:PID | 25A7:FA7C receiver. FA7B cable is not enabled for control. |
| Windows collections | Feature 08 on FF02, Input 09 on FF01 |
| Frame | Report ID, command, status, address high/low, length, 10 payload bytes, checksum |
| Read | 08 08 00 00 A0 07 00 00 00 00 00 00 00 00 00 00 9E |
| Write | Command 07, address 00 A0, length 07, block then zero padding |
| Checksums | Outgoing frame and lighting block independently sum to 0x55 modulo 256 |
| WebHID | Pass report ID separately. HIDAPI includes the ID in the 17-byte buffer. |

## Hardware observations

Green and blue from the original Windows utility, read through WebHID on the same wireless mouse:

- Green — 02 00 FF 00 96 96 28
- Blue — 02 00 00 FF FF 96 BF

With red breathing visible after closing the OEM utility, Windows HID reads through the receiver showed mode 01. Only the speed slider changed between captures.

| Breathing speed | Block at A0 |
| --- | --- |
| Initial | `01 FF 00 00 96 FF C0` |
| Maximum | `01 FF 00 00 28 FF 2E` |
| Minimum | `01 FF 00 00 FF FF 57` |

Byte 4 (zero-based) encodes breathing speed. The OEM slider gives 255 at minimum speed and 40 at maximum speed. Only the checksum also changed. The intermediate steps and time units remain unverified.

At minimum speed, moving only the brightness slider to minimum yielded `01 FF 00 00 FF 2D 29`. Byte 5 encodes breathing brightness and changed from 255 to 45. The RGB triplet stayed red. Continued breathing alone does not establish persistence across power cycles or support for real-time RGB updates.

Flow (“Поток”, mode 00) at minimum brightness yielded `00 FF 00 00 0A 48 04` at minimum speed and `00 FF 00 00 01 48 0D` at maximum speed. Byte 4 encodes speed (10 slowest, 1 fastest). Raising only brightness to maximum yielded `00 FF 00 00 01 FC 59`. Byte 5 encodes brightness (72 minimum, 252 maximum). Intermediate steps remain unverified. The retained FF 00 00 triplet does not establish which colors the effect displays.

The user observed a rainbow moving from right to left in Flow. Whether USB commands can change the direction or palette remains unknown.

Neon (“Неон”) with both sliders at maximum yielded `03 FF 00 00 28 FF 2C`. Lowering only speed to minimum yielded `03 FF 00 00 FF FF 55`. Lowering brightness to minimum at that speed yielded `03 FF 00 00 FF 2D 27`. Byte 4 encodes speed (255 slowest, 40 fastest) and byte 5 encodes brightness (45 minimum, 255 maximum). Both endpoints match breathing for each slider. Intermediate steps remain unverified.

Running (“Бег”) with both sliders at minimum yielded `05 FF 00 00 FF 2D 25`. Raising only speed to maximum yielded `05 FF 00 00 28 2D FC`. Raising brightness to maximum at that speed yielded `05 FF 00 00 28 FF 2A`. Byte 4 encodes speed (255 slowest, 40 fastest) and byte 5 encodes brightness (45 minimum, 255 maximum). Both sliders share their endpoints with Neon and breathing.

Color breathing (“Цветное дыхание”) with both sliders at maximum yielded `07 FF 00 00 28 FF 28`. Lowering only speed to minimum yielded `07 FF 00 00 FF FF 51`. Lowering brightness to minimum at that speed yielded `07 FF 00 00 FF 2D 23`. Byte 4 encodes speed (255 slowest, 40 fastest) and byte 5 encodes brightness (45 minimum, 255 maximum). The effect of the retained RGB triplet remains unverified.

Off (“Выкл.”) yielded `04 FF 00 00 FF 2D 26` after switching from color breathing at minimum speed and brightness. Only the mode and checksum changed. Bytes 1–5 retained their previous values, so the stored RGB triplet does not indicate whether lighting is on.

Selecting steady red after software Off yielded `02 FF 00 00 96 96 28`. The brightness slider position was unconfirmed. Moving only the physical switch to “on without lighting” yielded `04 FF 00 00 96 96 26`. The reported mode changed to 04, the same code as software Off. Only the checksum also changed. With the OEM utility closed, switching back restored visible steady red and the exact original block `02 FF 00 00 96 96 28`. These reads do not establish whether the switch writes persistent memory.

Mode 02 was observed during steady illumination. Bytes 1–3 (zero-based) are RGB. Steady red at the OEM minimum brightness (level 1, speed disabled) yielded `02 FF 00 00 FF 2D 28`. Raising only brightness to maximum yielded `02 FF 00 00 FF FF 56`. Byte 5 encodes brightness (45 minimum, 255 maximum). Intermediate steps remain unverified. Byte 4 stayed at 255 in both readings but was 150 in an earlier capture. Its role remains unknown. Preserve bytes 4–5 during recoloring. The final byte is the block checksum. Red was visually confirmed after a manual Aura transfer in Ardor Lab 0.2. No native Tauri hardware validation yet.

The app checks response ID, command, status, address, length and block checksum. It reads again before writing and compares all seven bytes afterward. A timeout after sending does not prove that the profile stayed unchanged. Verify with the OEM app before proceeding. No volatile lighting command is known.
