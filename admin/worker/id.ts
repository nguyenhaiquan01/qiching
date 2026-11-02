const BANG_CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** ULID (Crockford base32, 48 bit thời gian + 80 bit ngẫu nhiên) có tiền tố — id sắp xếp được theo thời gian tạo. */
export function taoIdBai(bayGio = Date.now()): string {
  let thoiGian = "";
  let t = bayGio;
  for (let i = 0; i < 10; i++) {
    thoiGian = BANG_CROCKFORD[t % 32] + thoiGian;
    t = Math.floor(t / 32);
  }
  const ngauNhien = crypto.getRandomValues(new Uint8Array(16));
  let duoi = "";
  for (const b of ngauNhien) duoi += BANG_CROCKFORD[b % 32];
  return `art_${thoiGian}${duoi}`;
}

export const MAU_ID_BAI = /^art_[0-9A-HJKMNP-TV-Z]{26}$/;
