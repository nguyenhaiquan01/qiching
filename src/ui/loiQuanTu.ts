/** Lấy cụm từ sau "quân tử dĩ" trong Đại Tượng Truyện (Hán Việt, bản Phan Bội Châu), ví dụ
 * "Tượng viết: Vân lôi Truân, quân tử dĩ kinh luân." -> "kinh luân". Một số quẻ chủ ngữ là
 * "Tiên vương"/"Hậu"/"Đại nhân" thay cho "quân tử", hoặc có dấu phẩy trước "dĩ" ("Quân tử, dĩ
 * …"); quẻ 5 nguồn ghi "quân từ". Lấy chữ "dĩ" ĐẦU TIÊN sau chủ ngữ. */
export function layLoiQuanTu(hanViet: string | undefined): string | undefined {
  const m = hanViet?.match(/(?:quân t[ửừ]|tiên vương|hậu|đại nhân),?\s+dĩ\s+([^.]+)/i);
  return m?.[1].trim();
}
