import { describe, expect, it } from "vitest";
import { NOI_DUNG_QUE_PHAN_BOI_CHAU } from "../../core/data/noiDungQuePhanBoiChau";
import { layLoiQuanTu } from "../loiQuanTu";

describe("layLoiQuanTu", () => {
  it("lấy cụm từ sau 'quân tử dĩ'", () => {
    expect(layLoiQuanTu("Tượng viết: Vân lôi Truân, quân tử dĩ kinh luân.")).toBe("kinh luân");
  });

  it("chấp nhận dấu phẩy trước 'dĩ' và chủ ngữ khác 'quân tử'", () => {
    expect(layLoiQuanTu("Tượng viết: Sơn thượng hữu trạch, Hàm. Quân tử, dĩ hư thụ nhân.")).toBe("hư thụ nhân");
    expect(layLoiQuanTu("Tượng viết: … Tiên vương dĩ minh phạt sắc pháp.")).toBe("minh phạt sắc pháp");
  });

  it("chỉ cắt ở chữ 'dĩ' đầu tiên sau chủ ngữ", () => {
    expect(layLoiQuanTu("Quân tử dĩ thuận đức, tích tiểu dĩ cao đại.")).toBe("thuận đức, tích tiểu dĩ cao đại");
  });

  it("có kết quả cho đủ 64 quẻ bản Phan Bội Châu", () => {
    const thieu = NOI_DUNG_QUE_PHAN_BOI_CHAU.filter((r) => !layLoiQuanTu(r.daiTuongTruyen.hanViet));
    expect(thieu.map((r) => r.soThuTu)).toEqual([]);
  });
});
