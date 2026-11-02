import { TIEN_TO_MEDIA } from "../shared/markdown";
import { slugify } from "../shared/slug";
import type { Env } from "./env";
import { LoiApi } from "./http";
import { MAU_ID_BAI } from "./id";
import { ghiLog } from "./log";

export const KICH_THUOC_TOI_DA = 5 * 1024 * 1024;

const DINH_DANG = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
} as const;
type DuoiAnh = keyof typeof DINH_DANG;

const ascii = (b: Uint8Array, tu: number, den: number) => String.fromCharCode(...b.subarray(tu, den));

/** Nhận diện ảnh bằng magic bytes — không tin `Content-Type`/đuôi file do client gửi. */
export function nhanDienAnh(b: Uint8Array): DuoiAnh | null {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b[0] === 0x89 && ascii(b, 1, 4) === "PNG") return "png";
  if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP") return "webp";
  if (ascii(b, 4, 8) === "ftyp" && ["avif", "avis"].includes(ascii(b, 8, 12))) return "avif";
  return null;
}

async function bamNgan(du: Uint8Array): Promise<string> {
  const bam = new Uint8Array(await crypto.subtle.digest("SHA-256", du));
  return [...bam.subarray(0, 4)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

/**
 * Upload ảnh (multipart: `file`, `articleId` tuỳ chọn). Tên file do server đặt, có hash nội dung
 * → URL bất biến, cache `immutable` được. Trả đường dẫn tương đối `/bai-viet/media/...`.
 */
export async function uploadAnh(req: Request, env: Env, actor: string): Promise<{ url: string }> {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new LoiApi(400, "Body phải là multipart/form-data");
  }
  const file = form.get("file");
  if (!file || typeof file === "string") throw new LoiApi(400, "Thiếu file ảnh");
  if (file.size > KICH_THUOC_TOI_DA) throw new LoiApi(413, "Ảnh vượt quá 5 MB");

  const du = new Uint8Array(await file.arrayBuffer());
  const duoi = nhanDienAnh(du);
  if (!duoi) throw new LoiApi(415, "Chỉ nhận ảnh JPEG, PNG, WebP hoặc AVIF");

  const articleId = form.get("articleId");
  const thuMuc = typeof articleId === "string" && MAU_ID_BAI.test(articleId) ? articleId : "chung";
  const ten = slugify(file.name.replace(/\.[^.]*$/, "")).slice(0, 50) || "anh";
  const duongDan = `${thuMuc}/${await bamNgan(du)}-${ten}.${duoi}`;

  await env.R2.put(`media/${duongDan}`, du, { httpMetadata: { contentType: DINH_DANG[duoi] } });
  await ghiLog(env, "media_upload", actor, { key: duongDan, size: du.length });
  return { url: `${TIEN_TO_MEDIA}${duongDan}` };
}
