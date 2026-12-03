import React, { useState, useMemo } from "react";
import LearnCard from "../components/LearnCard";
import QueSelectionGrid from "../components/QueSelectionGrid";
import { NOI_DUNG_QUE_PHAN_BOI_CHAU } from "../core/data/noiDungQuePhanBoiChau";
import "./HocGhiNho.css";

/**
 * Trang học ghi nhớ Spaced Repetition
 * 
 * Người dùng chọn loại nội dung muốn học:
 * - Soán Từ: 64 thẻ (1 cho mỗi quẻ)
 * - Đại Tượng Truyện: 64 thẻ (1 cho mỗi quẻ)
 * - Cả 2: 128 thẻ (2 cho mỗi quẻ)
 * 
 * Cũng có thể chọn quẻ cụ thể (từ 1-64)
 */
export const HocGhiNho: React.FC = () => {
  // Selection state - Content types
  const [includeSoanTu, setIncludeSoanTu] = useState(true);
  const [includeDaiTuong, setIncludeDaiTuong] = useState(true);
  
  // Selection state - Quẻ numbers
  const [selectedQueNumbers, setSelectedQueNumbers] = useState<Set<number>>(
    new Set(Array.from({ length: 64 }, (_, i) => i + 1))
  );
  
  const [sessionStarted, setSessionStarted] = useState(false);

  // Build card list dựa trên selection
  const cards = useMemo(() => {
    const result: Array<{
      id: string;
      title: string;
      contentType: "soanTu" | "daiTuongTruyen";
      data: typeof NOI_DUNG_QUE_PHAN_BOI_CHAU[0];
    }> = [];

    NOI_DUNG_QUE_PHAN_BOI_CHAU.forEach((que) => {
      // Only include if quẻ is selected
      if (!selectedQueNumbers.has(que.soThuTu)) {
        return;
      }

      // Soán Từ
      if (includeSoanTu) {
        result.push({
          id: `${que.soThuTu}-soan`,
          title: `Quẻ ${que.soThuTu} - Soán Từ`,
          contentType: "soanTu",
          data: que,
        });
      }

      // Đại Tượng Truyện
      if (includeDaiTuong) {
        result.push({
          id: `${que.soThuTu}-dai`,
          title: `Quẻ ${que.soThuTu} - Đại Tượng Truyện`,
          contentType: "daiTuongTruyen",
          data: que,
        });
      }
    });

    return result;
  }, [includeSoanTu, includeDaiTuong, selectedQueNumbers]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [results, setResults] = useState<Record<string, "remember" | "forget">>(
    {}
  );
  const [stats, setStats] = useState({ remember: 0, forget: 0 });

  const currentCard = cards[currentIndex];

  const handleReview = (result: "remember" | "forget") => {
    setResults((prev) => ({
      ...prev,
      [currentCard.id]: result,
    }));

    setStats((prev) => ({
      ...prev,
      [result]: prev[result] + 1,
    }));

    // Move to next card
    setTimeout(() => {
      if (currentIndex < cards.length - 1) {
        setCurrentIndex(currentIndex + 1);
      } else {
        alert("🎉 Hoàn thành! Đã review tất cả thẻ.");
      }
    }, 1500);
  };

  const handlePrevious = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  const handleNext = () => {
    if (currentIndex < cards.length - 1) {
      setCurrentIndex(currentIndex + 1);
    }
  };

  const handleJumpTo = (index: number) => {
    setCurrentIndex(Math.max(0, Math.min(index, cards.length - 1)));
  };

  const handleStartSession = () => {
    if (!includeSoanTu && !includeDaiTuong) {
      alert("Vui lòng chọn ít nhất 1 loại nội dung để học");
      return;
    }
    if (selectedQueNumbers.size === 0) {
      alert("Vui lòng chọn ít nhất 1 quẻ để học");
      return;
    }
    setSessionStarted(true);
    setCurrentIndex(0);
    setResults({});
    setStats({ remember: 0, forget: 0 });
  };

  const handleToggleQue = (queNumber: number) => {
    setSelectedQueNumbers((prev) => {
      const next = new Set(prev);
      if (next.has(queNumber)) {
        next.delete(queNumber);
      } else {
        next.add(queNumber);
      }
      return next;
    });
  };

  const handleSelectAllQue = () => {
    setSelectedQueNumbers(new Set(Array.from({ length: 64 }, (_, i) => i + 1)));
  };

  const handleClearAllQue = () => {
    setSelectedQueNumbers(new Set());
  };

  const handleRandomSelectQue = (count: number) => {
    const allQueNumbers = Array.from({ length: 64 }, (_, i) => i + 1);
    const shuffled = allQueNumbers.sort(() => Math.random() - 0.5);
    setSelectedQueNumbers(new Set(shuffled.slice(0, count)));
  };

  const handleResetSession = () => {
    setSessionStarted(false);
  };

  const handleRestartCurrentSession = () => {
    setCurrentIndex(0);
    setResults({});
    setStats({ remember: 0, forget: 0 });
  };

  const progress = cards.length > 0 ? ((currentIndex + 1) / cards.length) * 100 : 0;
  const reviewedCount = Object.keys(results).length;

  // Content selection screen
  if (!sessionStarted) {
    const totalCards = selectedQueNumbers.size * (Number(includeSoanTu) + Number(includeDaiTuong));
    
    const loaiNoiDung = [
      { nhan: "Soán Từ", moTa: "Dịch và giảng thích tên quẻ", bat: includeSoanTu, doi: setIncludeSoanTu },
      { nhan: "Đại Tượng Truyện", moTa: "Dịch và giảng thích hình tượng quẻ", bat: includeDaiTuong, doi: setIncludeDaiTuong },
    ];

    // Cùng bố cục với trang "64 Quẻ Kinh Dịch": một thẻ `.the` ngoài, các khối con là `.the`
    // có tiêu đề chữ hoa nhỏ, chọn bằng chip — và trải hết bề rộng để bảng 8×8 rộng rãi.
    return (
      <div className="the hoc-chon">
        <h2>Học ghi nhớ Kinh Dịch</h2>
        <p className="giai-thich hoc-chon-mo-ta">
          Chọn loại nội dung và các quẻ muốn học, rồi bấm Bắt đầu học.
        </p>

        <div className="the">
          <h2>Loại nội dung</h2>
          <div className="hang-chip" role="group" aria-label="Chọn loại nội dung muốn học">
            {loaiNoiDung.map((l) => (
              <button
                key={l.nhan}
                type="button"
                className={`chip-loc${l.bat ? " dang-hien" : ""}`}
                onClick={() => l.doi(!l.bat)}
                aria-pressed={l.bat}
                title={l.moTa}
              >
                <span className="chip-loc-cham" aria-hidden="true" />
                {l.nhan}
              </button>
            ))}
          </div>
        </div>

        <div className="the">
          <h2>Chọn quẻ để học</h2>
          <QueSelectionGrid
            selectedQueNumbers={selectedQueNumbers}
            onToggleQue={handleToggleQue}
            onSelectAll={handleSelectAllQue}
            onClearAll={handleClearAllQue}
            onRandomSelect={handleRandomSelectQue}
            hienSoanTu={includeSoanTu}
            hienDaiTuong={includeDaiTuong}
          />
        </div>

        <div className="hoc-bat-dau">
          <span className="hoc-so-the">
            {totalCards > 0
              ? `${totalCards} thẻ (${selectedQueNumbers.size} quẻ × ${Number(includeSoanTu) + Number(includeDaiTuong)} loại)`
              : "Chọn ít nhất 1 quẻ & 1 loại nội dung"}
          </span>
          <button className="nut" onClick={handleStartSession} disabled={totalCards === 0}>
            Bắt đầu học
          </button>
        </div>
      </div>
    );
  }

  // Learning session screen
  return (
    <div className="hoc-ghi-nho">
      {/* Header */}
      <div className="hnh-header">
        <h1>🧠 Học Ghi Nhớ Kinh Dịch</h1>
        <p className="subtitle">
          Spaced Repetition Learning - {cards.length} thẻ
          ({selectedQueNumbers.size} quẻ × {Number(includeSoanTu) + Number(includeDaiTuong)} loại)
        </p>
      </div>

      {/* Stats */}
      <div className="stats-bar">
        <div className="stat-item">
          <span className="stat-label">Tiến độ:</span>
          <span className="stat-value">
            {currentIndex + 1} / {cards.length}
          </span>
        </div>
        <div className="stat-item">
          <span className="stat-label">✅ Nhớ:</span>
          <span className="stat-value remember">{stats.remember}</span>
        </div>
        <div className="stat-item">
          <span className="stat-label">❌ Quên:</span>
          <span className="stat-value forget">{stats.forget}</span>
        </div>
        <div className="stat-item">
          <span className="stat-label">Review:</span>
          <span className="stat-value">
            {reviewedCount} / {cards.length}
          </span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="progress-container">
        <div className="progress-bar" style={{ width: `${progress}%` }} />
      </div>

      {/* Main Card */}
      <div className="card-container">
        {currentCard && (
          <LearnCard
            key={currentCard.id}
            content={currentCard.data[currentCard.contentType]}
            title={currentCard.title}
            index={currentIndex}
            total={cards.length}
            onReview={handleReview}
            queThuong={currentCard.data.queThuong}
            queHa={currentCard.data.queHa}
            tenQue={currentCard.data.tenQue}
          />
        )}
      </div>

      {/* Navigation */}
      <div className="navigation-buttons">
        <button
          className="nav-btn prev nut phu"
          onClick={handlePrevious}
          disabled={currentIndex === 0}
        >
          ← Quay lại
        </button>

        <div className="jump-control">
          <input
            type="number"
            min={1}
            max={cards.length}
            value={currentIndex + 1}
            onChange={(e) => {
              const val = parseInt(e.target.value);
              if (!isNaN(val)) {
                handleJumpTo(val - 1);
              }
            }}
            className="jump-input"
          />
          <span className="jump-label">/ {cards.length}</span>
        </div>

        <button
          className="nav-btn next nut phu"
          onClick={handleNext}
          disabled={currentIndex === cards.length - 1}
        >
          Tiếp theo →
        </button>
      </div>

      {/* Session Control */}
      <div className="session-control">
        <button className="restart-btn nut phu" onClick={handleRestartCurrentSession}>
          ↻ Quay lại từ đầu
        </button>
        <button className="change-content-btn nut phu" onClick={handleResetSession}>
          ⚙️ Thay đổi nội dung
        </button>
      </div>

      {/* Finish Message */}
      {currentIndex === cards.length - 1 && reviewedCount === cards.length && (
        <div className="finish-message">
          <h2>🎊 Hoàn thành buổi học!</h2>
          <p>
            Nhớ: <strong>{stats.remember}</strong> | Quên: <strong>{stats.forget}</strong>
          </p>
          <p className="accuracy">
            Độ chính xác: <strong>{Math.round((stats.remember / cards.length) * 100)}%</strong>
          </p>
          <button className="reset-button nut" onClick={handleResetSession}>
            ↻ Học lại
          </button>
        </div>
      )}

      {/* Debug Info (for development) */}
      <div className="debug-info">
        <details>
          <summary>ℹ️ Debug Info</summary>
          <pre>{JSON.stringify(currentCard?.data[currentCard.contentType], null, 2)}</pre>
        </details>
      </div>
    </div>
  );
};

export default HocGhiNho;
