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

Mode 02 was observed during steady illumination. Bytes 1–3 (zero-based) are RGB. Bytes 4–5 are opaque. Preserve both. The final byte is the block checksum. Red was visually confirmed after a manual Aura transfer in Ardor Lab 0.2. No native Tauri hardware validation yet.

The app checks response ID, command, status, address, length and block checksum. It reads again before writing and compares all seven bytes afterward. A timeout after sending does not prove that the profile stayed unchanged. Verify with the OEM app before proceeding. No volatile lighting command is known.
