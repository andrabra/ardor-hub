pub type Block = [u8; 7];

fn checksum(data: &[u8]) -> u8 {
    data.iter().fold(0x55u8, |sum, &b| sum.wrapping_sub(b))
}

// Report ID is part of the HIDAPI buffer, unlike WebHID.
pub fn request(write: Option<Block>) -> [u8; 17] {
    let mut frame = [0; 17];
    frame[..6].copy_from_slice(&[8, 8, 0, 0, 0xa0, 7]);
    if let Some(data) = write {
        frame[1] = 7;
        frame[6..13].copy_from_slice(&data);
    }
    frame[16] = checksum(&frame[..16]);
    frame
}

pub fn decode(frame: &[u8]) -> Result<Option<Block>, String> {
    if frame.len() < 17 || frame[0..2] != [9, 8] || frame[3..5] != [0, 0xa0] {
        return Ok(None);
    }
    if frame[2] != 0 || frame[5] != 7 || checksum(&frame[6..13]) != 0 {
        return Err("Invalid RGB response or sleeping mouse".into());
    }
    let mut block = [0; 7];
    block.copy_from_slice(&frame[6..13]);
    Ok(Some(block))
}

fn valid_profile(block: Block) -> bool {
    let [mode, _, _, _, speed, brightness, _] = block;
    if checksum(&block) != 0 {
        return false;
    }
    match mode {
        0 => (1..=10).contains(&speed) && (72..=252).contains(&brightness),
        1 | 3 | 5 | 7 => speed >= 40 && brightness >= 45,
        2 => brightness >= 45,
        4 => true,
        _ => false,
    }
}

pub fn validate_change(before: Block, next: Block) -> Result<(), String> {
    if !valid_profile(before) || !valid_profile(next) || before == next {
        return Err("Invalid or unchanged lighting profile".into());
    }
    if (!matches!(next[0], 1 | 2) && before[1..4] != next[1..4])
        || (matches!(next[0], 2 | 4) && before[4] != next[4])
        || (next[0] == 4 && before[5] != next[5])
    {
        return Err("Unsupported parameter change for this mode".into());
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn receiver_frames() {
        assert_eq!(request(None)[16], 0x9e);
        let mut frame = [9, 8, 0, 0, 160, 7, 2, 0, 255, 0, 150, 150, 40, 0, 0, 0, 72];
        let green = decode(&frame).unwrap().unwrap();
        validate_change(green, [2, 255, 0, 0, 150, 150, 40]).unwrap();
        assert!(validate_change(green, green).is_err());
        frame[8] = 0;
        assert!(decode(&frame).is_err());
        let blue = [2, 0, 0, 255, 255, 150, 191];
        let next = [2, 255, 0, 0, 255, 150, 191];
        validate_change(blue, next).unwrap();
        assert_eq!(checksum(&request(Some(next))), 0);
    }

    #[test]
    fn allow_only_known_modes_and_parameters() {
        let red = [2, 255, 0, 0, 255, 45, 40];
        let profile = |mode: u8, speed: u8, brightness: u8| {
            let mut b = [mode, 255, 0, 0, speed, brightness, 0];
            b[6] = checksum(&b[..6]);
            b
        };
        for mode in [1, 3, 5, 7] {
            validate_change(red, profile(mode, 40, 255)).unwrap();
            assert!(validate_change(red, profile(mode, 39, 255)).is_err());
        }
        validate_change(red, profile(0, 10, 72)).unwrap();
        validate_change(red, profile(4, 255, 45)).unwrap();
        for bad in [profile(6, 255, 45), profile(0, 1, 255), profile(2, 150, 45),
                    profile(4, 255, 46), profile(5, 40, 44), [3, 0, 255, 0, 40, 255, 44]] {
            assert!(validate_change(red, bad).is_err());
        }
    }
}
