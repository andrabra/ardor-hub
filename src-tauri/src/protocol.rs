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

pub fn recolor(mut block: Block, rgb: [u8; 3]) -> Result<Block, String> {
    if block[0] != 2 || checksum(&block) != 0 || block[1..4] == rgb {
        return Err("Expected a valid static profile and a different color".into());
    }
    block[1..4].copy_from_slice(&rgb);
    block[6] = checksum(&block[..6]);
    Ok(block)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn receiver_frames() {
        assert_eq!(request(None)[16], 0x9e);
        let mut frame = [9, 8, 0, 0, 160, 7, 2, 0, 255, 0, 150, 150, 40, 0, 0, 0, 72];
        let green = decode(&frame).unwrap().unwrap();
        assert_eq!(recolor(green, [255, 0, 0]).unwrap(), [2, 255, 0, 0, 150, 150, 40]);
        assert!(recolor(green, [0, 255, 0]).is_err());
        frame[8] = 0;
        assert!(decode(&frame).is_err());
        let blue = [2, 0, 0, 255, 255, 150, 191];
        let next = recolor(blue, [255, 0, 0]).unwrap();
        assert_eq!(next, [2, 255, 0, 0, 255, 150, 191]);
        assert_eq!(checksum(&request(Some(next))), 0);
    }
}
