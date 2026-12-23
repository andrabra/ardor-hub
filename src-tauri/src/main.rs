#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod protocol;
use hidapi::{HidApi, HidDevice};
use protocol::{decode, request, validate_change, Block};
use std::time::{Duration, Instant};
use std::sync::Mutex;

static BUS: Mutex<()> = Mutex::new(());

#[tauri::command]
fn aura_profile() -> Result<String, String> {
    let dir = std::path::Path::new(r"C:\Program Files (x86)\LightingService");
    std::fs::read_to_string(dir.join(r"script\LastScript.xml"))
        .or_else(|err| match err.kind() {
            std::io::ErrorKind::NotFound => std::fs::read_to_string(dir.join("LastProfile.xml")),
            _ => Err(err),
        })
        .map_err(|_| "Aura profile unavailable".to_string())
}

fn api() -> Result<HidApi, String> {
    HidApi::new().map_err(|_| "Cannot enumerate HID devices".to_string())
}

#[tauri::command]
fn inventory() -> Result<Vec<[u16; 4]>, String> {
    let api = api()?;
    Ok(api.device_list().filter(|d| d.usage_page() >= 0xff00)
        .map(|d| [d.vendor_id(), d.product_id(), d.usage_page(), d.usage()]).collect())
}

// Windows exposes Feature 08 and Input 09 on separate top-level collections.
struct Receiver {
    tx: HidDevice,
    rx: HidDevice,
}

impl Receiver {
    fn open() -> Result<Self, String> {
        let api = api()?;
        let open_page = |page: u16| -> Result<HidDevice, String> {
            let mut candidates = api.device_list().filter(|d| {
                d.vendor_id() == 0x25a7 && d.product_id() == 0xfa7c && d.usage_page() == page
            });
            let one = candidates.next().ok_or("Immortality receiver not found")?;
            if candidates.next().is_some() {
                return Err("Multiple receivers. Connect only one.".into());
            }
            one.open_device(&api).map_err(|_| "Cannot open receiver. Close other RGB tools.".into())
        };
        Ok(Self { tx: open_page(0xff02)?, rx: open_page(0xff01)? })
    }

    fn send(&self, data: Option<Block>) -> Result<(), String> {
        self.tx.send_feature_report(&request(data)).map_err(|_| "HID transfer failed".into())
    }

    fn read(&self) -> Result<Block, String> {
        self.send(None)?;
        let start = Instant::now();
        let mut buf = [0; 64];
        while start.elapsed() < Duration::from_secs(3) {
            let n = self.rx.read_timeout(&mut buf, 150).map_err(|_| "HID read failed")?;
            if let Some(block) = decode(&buf[..n])? {
                return Ok(block);
            }
        }
        Err("No response. Wake the mouse and retry reading.".into())
    }
}

#[tauri::command]
fn receiver() -> Result<u16, String> {
    Receiver::open()?;
    Ok(0xfa7c)
}

async fn transact(change: Option<(Block, Block)>) -> Result<Block, String> {
    tauri::async_runtime::spawn_blocking(move || -> Result<Block, String> {
        let _guard = BUS.try_lock().map_err(|_| "HID busy")?;
        let device = Receiver::open()?;
        let before = device.read()?;
        let Some((expected, next)) = change else { return Ok(before) };
        if before != expected {
            return Err("Profile changed. Read again before writing.".into());
        }
        validate_change(before, next)?;
        device.send(Some(next))?;
        std::thread::sleep(Duration::from_millis(500));
        let after = device.read()?;
        if after != next {
            return Err("Write not verified. Check the original utility.".into());
        }
        Ok(after)
    }).await.map_err(|_| "HID worker failed".to_string())?
}

#[tauri::command]
async fn read_rgb() -> Result<Block, String> {
    transact(None).await
}

#[tauri::command]
async fn write_profile(expected: Block, next: Block) -> Result<Block, String> {
    transact(Some((expected, next))).await
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![aura_profile, inventory, receiver, read_rgb, write_profile])
        .run(tauri::generate_context!())
        .expect("Ardor Hub failed to start");
}
