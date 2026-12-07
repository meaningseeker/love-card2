import { useEffect, useRef, useState } from 'react';
import './App.css';
import MeadowBlush from './components/MeadowBlush';

function getVocative(name) {
  const trimmed = name.trim();
  if (!trimmed) return '';

  const lastChar = trimmed[trimmed.length - 1];
  const code = lastChar.charCodeAt(0);

  if (code >= 0xac00 && code <= 0xd7a3) {
    const hasFinalConsonant = (code - 0xac00) % 28 !== 0;
    return trimmed + (hasFinalConsonant ? '아' : '야');
  }

  return trimmed + '야';
}

function getMessageFontSize(message, viewportWidth) {
  const baseSize = Math.max(30, Math.min(43, viewportWidth * 0.08));
  const minSize = 18;
  const maxRows = viewportWidth <= 390 ? 10 : viewportWidth <= 600 ? 6 : 4;
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) return baseSize;

  const contentWidth = Math.min(246, viewportWidth - 64);
  for (let size = baseSize; size >= minSize; size -= 1) {
    context.font = `${size}px Georgia`;
    const rows = message.split('\n').reduce((total, line) => {
      if (!line) return total + 1;

      let lineWidth = 0;
      let wrappedRows = 1;
      for (const character of line) {
        const characterWidth = context.measureText(character).width + 2;
        if (lineWidth + characterWidth > contentWidth && lineWidth > 0) {
          wrappedRows += 1;
          lineWidth = characterWidth;
        } else {
          lineWidth += characterWidth;
        }
      }
      return total + wrappedRows;
    }, 0);

    if (rows * size * 1.5 <= maxRows * baseSize * 1.5) return size;
  }

  return minSize;
}

export default function App() {
  const audioRef = useRef(null);
  const cameraControllerRef = useRef(null);
  const [opened, setOpened] = useState(false);
  const [isPositioning, setIsPositioning] = useState(false);
  const [savedCamera, setSavedCamera] = useState(null);

  useEffect(() => {
    cameraControllerRef.current?.setMovementEnabled(isPositioning);
  }, [isPositioning]);

  const [cardData] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.hash.slice(1));

      const raw = params.get('card');
      if (!raw) return null;

      const parsed = JSON.parse(raw);

      if (
        typeof parsed.name !== 'string' ||
        typeof parsed.message !== 'string' ||
        !parsed.name.trim() ||
        !parsed.message.trim()
      ) {
        return null;
      }

      const camera = parsed.camera;
      const validCamera =
        camera &&
        Array.isArray(camera.position) &&
        camera.position.length === 3 &&
        camera.position.every(Number.isFinite) &&
        Array.isArray(camera.rotation) &&
        camera.rotation.length === 3 &&
        camera.rotation.every(Number.isFinite);

      return {
        name: parsed.name.trim(),
        message: parsed.message.trim(),
        camera: validCamera ? camera : null,
      };
    } catch {
      return null;
    }
  });

  const [recipientName, setRecipientName] = useState('');
  const [letterMessage, setLetterMessage] = useState('');
  const [generatedLink, setGeneratedLink] = useState('');
  const [copyMessage, setCopyMessage] = useState('');
  const [viewportWidth, setViewportWidth] = useState(window.innerWidth);

  useEffect(() => {
    const updateViewportWidth = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', updateViewportWidth);
    return () => window.removeEventListener('resize', updateViewportWidth);
  }, []);

  const displayName = cardData?.name || '';
  const vocativeName = getVocative(displayName);
  const messageLines = (cardData?.message || '').split('\n');
  const messageFontSize = getMessageFontSize(
    cardData?.message || '',
    viewportWidth,
  );

  const createShareLink = () => {
    const name = recipientName.trim();
    const message = letterMessage.trim();

    if (!name || !message) return;

    const payload = {
      v: 1,
      name,
      message,
      camera: savedCamera,
    };
    const encoded = encodeURIComponent(JSON.stringify(payload));

    const shareUrl =
      window.location.origin +
      window.location.pathname +
      window.location.search +
      '#card=' +
      encoded;

    setGeneratedLink(shareUrl);
    setCopyMessage('');
  };

  const copyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(generatedLink);
      setCopyMessage('링크를 복사했어요.');
    } catch {
      setCopyMessage('복사할 수 없어요. 링크를 직접 선택해 복사해 주세요.');
    }
  };

  return (
    <main className="love-page">
      <audio ref={audioRef} src="/love.mp3" loop preload="auto" />

      <div className="meadow-background">
        <MeadowBlush
          initialCamera={cardData?.camera || undefined}
          onCameraReady={(controller) => {
            cameraControllerRef.current = controller;
            controller?.setMovementEnabled(isPositioning);
          }}
        />
      </div>

      {!cardData && isPositioning ? (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10000,
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            padding: '36px 20px',
            pointerEvents: 'none',
          }}
        >
          <button
            type="button"
            onClick={() => {
              const pose = cameraControllerRef.current?.getPose();
              if (!pose) {
                alert('카메라를 불러오는 중이에요. 잠시 후 다시 눌러 주세요.');
                return;
              }
              setSavedCamera(pose);
              setGeneratedLink('');
              setCopyMessage('');
              setIsPositioning(false);
            }}
            style={{
              pointerEvents: 'auto',
              border: '1px solid rgba(255,255,255,0.8)',
              borderRadius: '999px',
              padding: '16px 28px',
              background: 'rgba(255,255,255,0.92)',
              color: '#79565b',
              fontSize: '16px',
              fontWeight: 700,
              boxShadow: '0 8px 30px rgba(60,35,35,0.18)',
              cursor: 'pointer',
            }}
          >
            이 위치에 편지 놓기
          </button>
        </div>
      ) : cardData ? (
        <div className="love-overlay">
          <section className={`letter-card ${opened ? 'opened' : ''}`}>
            <div className="card-top">
              <span>A LITTLE LETTER FOR YOU</span>
              <div className="heart">♥</div>
            </div>

            {!opened ? (
              <div className="closed-letter">
                <p className="small-intro handwriting">
                  내가 너무너무 좋아하는 사람에게
                </p>

                <h1 className="handwriting">{vocativeName}</h1>

                <div className="gold-line" />

                <p className="preview handwriting">{vocativeName} 있잖아...!</p>

                <button
                  className="open-button"
                  onClick={() => {
                    setOpened(true);
                    if (audioRef.current) audioRef.current.volume = 0.5;
                    audioRef.current?.play();
                  }}
                >
                  ♥ 편지 열어보기
                </button>

                <p className="hint">작은 편지에 마음을 담았어요</p>
              </div>
            ) : (
              <div className="opened-letter">
                <p className="small-intro reveal delay-1">TO. {displayName}</p>

                <h1 className="reveal delay-2 handwriting">{vocativeName}</h1>

                <div className="gold-line reveal delay-2" />

                <div
                  className="message reveal delay-3"
                  style={{ '--message-font-size': `${messageFontSize}px` }}
                >
                  {messageLines.map((line, index) => (
                    <p
                      key={index}
                      className={
                        index === messageLines.length - 1 ? 'highlight' : ''
                      }
                    >
                      {line || '\u00A0'}
                    </p>
                  ))}
                </div>

                <p className="english reveal delay-4">
                  You make my little world brighter.
                </p>

                <div className="signature reveal delay-4">
                  WITH LOVE <span>♥</span>
                </div>
              </div>
            )}
          </section>

          <p className="bottom-caption">
            SOME FEELINGS DESERVE A LITTLE MORE SPACE.
          </p>
        </div>
      ) : (
        <div className="author-overlay">
          <section className="author-card">
            {savedCamera && (
              <p
                style={{
                  margin: '0 0 18px',
                  padding: '10px 14px',
                  borderRadius: '12px',
                  background: 'rgba(232, 242, 230, 0.8)',
                  color: '#66836b',
                  fontSize: '13px',
                  lineHeight: 1.6,
                  textAlign: 'center',
                }}
              >
                ✓ 이제 편지는 설정한 위치에서 펼쳐질 거예요!
              </p>
            )}

            <p className="author-kicker">A LITTLE LETTER FOR YOU</p>
            <h1>마음을 담아 편지를 써보세요</h1>
            <p className="author-description">
              이름과 전하고 싶은 말을 적으면 나만의 편지 링크가 만들어져요.
            </p>

            <p
              style={{
                margin: '-8px 0 20px',
                color: '#987d7d',
                fontSize: '12px',
                lineHeight: 1.7,
              }}
            >
              ※오른쪽 드롭핀을 누르면, 꽃밭 속 원하는 장소로 이동할 수 있어요 !
              (pc만 지원됨)
            </p>

            <label htmlFor="recipient-name">받는 사람 이름</label>
            <input
              id="recipient-name"
              className="author-input"
              type="text"
              placeholder="예: 예린"
              value={recipientName}
              maxLength={30}
              onChange={(e) => setRecipientName(e.target.value)}
            />

            <label htmlFor="letter-message">편지 내용</label>
            <textarea
              id="letter-message"
              className="author-textarea"
              placeholder={'예시)\n내가\n너무너무\n좋아해 !!'}
              value={letterMessage}
              maxLength={1000}
              onChange={(e) => setLetterMessage(e.target.value)}
            />

            <button
              className="author-submit"
              onClick={createShareLink}
              disabled={!recipientName.trim() || !letterMessage.trim()}
            >
              편지 링크 만들기
            </button>

            {generatedLink && (
              <div className="generated-link">
                <p>편지 링크가 만들어졌어요!</p>
                <input
                  type="text"
                  readOnly
                  value={generatedLink}
                  onFocus={(e) => e.target.select()}
                />
                <button onClick={copyShareLink}>링크 복사하기</button>
                <span>{copyMessage}</span>
              </div>
            )}
          </section>

          <button
            type="button"
            aria-label="편지 위치 지정하기"
            title="편지 위치 지정하기"
            onClick={() => setIsPositioning(true)}
            className="location-button"
          >
            <svg
              width="27"
              height="27"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d="M20 10C20 15.2 12 22 12 22S4 15.2 4 10a8 8 0 1 1 16 0Z"
                fill="#D98291"
              />
              <circle cx="12" cy="10" r="2.8" fill="white" />
            </svg>
          </button>
        </div>
      )}

      <style>{`
        * {
          box-sizing: border-box;
        }

        .love-page {
          position: relative;
          width: 100%;
          min-height: 100svh;
          overflow-x: clip;
          overflow-y: visible;
          background: #e8d9c8;
          isolation: isolate;
        }

        .meadow-background {
          position: fixed;
          inset: -30px 0 -100px 0;
          z-index: 0;
          transform: translateY(-100px);
        }

        .meadow-background > * {
          width: 100%;
          height: 100%;
        }

        .love-overlay {
          position: relative;
          z-index: 1;
          min-height: 100svh;
          width: 100%;
          padding: 56px 24px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 14px;
          transform: none;
        }


        .location-button {
          position: relative;
          z-index: 30;
          width: 62px;
          height: 62px;
          flex-shrink: 0;
          justify-self: center;
          align-self: center;
          border-radius: 50%;
          border: 1px solid rgba(255,255,255,0.9);
          background: rgba(255,250,248,0.94);
          color: #9b6f73;
          box-shadow: 0 8px 28px rgba(65,42,42,0.2);
          font-size: 29px;
          cursor: pointer;
          display: grid;
          place-items: center;
          transition: transform 0.22s ease, box-shadow 0.22s ease;
        }

        .location-button:hover {
          transform: scale(1.08);
          box-shadow: 0 11px 32px rgba(65,42,42,0.26);
        }

        .location-button:active {
          transform: scale(0.96);
        }

        .letter-card {
          width: 100%;
          max-width: 280px;
          min-height: 340px;
          padding: 18px 16px;
          position: relative;
          display: flex;
          flex-direction: column;
          background:
            linear-gradient(145deg, #fffdf6, #f8efdf);
          border: 1px solid rgba(181, 146, 91, 0.55);
          border-radius: 5px;
          box-shadow:
            0 25px 70px rgba(57, 37, 28, 0.22),
            inset 0 0 0 7px rgba(255,255,255,0.45);
          color: #594638;
          transition: transform 0.7s ease;
        }

        .letter-card::before {
          content: "";
          position: absolute;
          inset: 13px;
          border: 1px solid rgba(190, 155, 103, 0.3);
          pointer-events: none;
          
        }

        .card-top {
          text-align: center;
          font-size: 10px;
          letter-spacing: 4px;
          color: #a58b65;
        }

        .heart {
          margin: 22px auto 8px;
          width: 42px;
          height: 42px;
          display: grid;
          place-items: center;
          border: 1px solid #c7a878;
          border-radius: 50%;
          color: #bb7d76;
          font-size: 19px;
        }

        .closed-letter,
        .opened-letter {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
        }

        .small-intro {
          color: #a58b65;
          font-size: 13px;
          letter-spacing: 2px;
          margin: 18px 0;
        }

        .letter-card h1 {
          font-family: Georgia, serif;
          font-size: clamp(38px, 10vw, 54px);
          font-weight: 400;
          letter-spacing: 4px;
          margin: 10px 0 24px;
          color: #604b3c;
        }

        .gold-line {
          width: 65px;
          height: 1px;
          background: #c7a878;
          margin: 0 auto 24px;
        }

        .preview {
          color: #8f7867;
          font-size: 15px;
          margin: 0 0 30px;
        }

        .open-button,
        .music-button {
  /* 여백 균형 맞추기 (상하 10px, 좌우 18px) */
  padding: 10px 18px;
  
  /* 세련된 톤온톤 컬러 매칭 */
  background-color: #7c624e;
  border: 1px solid #a68963;
  color: #fdfbf7;
  
  /* 폰트 및 모서리 정돈 */
  border-radius: 6px;
  font-size: 14px;
  font-weight: 500;
  letter-spacing: 0.5px;
  
  /* 은은한 입체감과 부드러운 전환 */
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  cursor: pointer;
  transition: all 0.2s ease;
}

/* 마우스를 올렸을 때의 반응 추가 */
.open-button:hover,
.music-button:hover {
  background-color: #695240;
  border-color: #c2a57c;
  transform: translateY(-1px);
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.15);
}

/* 클릭했을 때 눌리는 느낌 */
.open-button:active,
.music-button:active {
  transform: translateY(0);
}

        .open-button:hover,
        .music-button:hover {
          background: #f697d0ff;
          transform: translateY(-2px);
        }

        .hint {
          margin-top: 20px;
          font-size: 11px;
          color: #b5a18c;
          letter-spacing: 1px;
        }

        .message {
          margin: 4px 0 20px;
          font-family: Georgia, serif;
          font-size: var(--message-font-size, clamp(30px, 8vw, 43px));
          line-height: 1.5;
          letter-spacing: 2px;
          color: #705747;
        }

        .message p {
          margin: 0;
        }

        .message .highlight {
          color: #b77c76;
        }

        .english {
          color: #a58b75;
          font-family: Georgia, serif;
          font-style: italic;
          font-size: 13px;
          margin: 0 0 30px;
        }

        .signature {
          color: #ad946f;
          font-size: 10px;
          letter-spacing: 4px;
          margin-bottom: 24px;
        }

        .signature span {
          color: #bb7d76;
          margin-left: 5px;
        }

        .music-button {
          background: transparent;
          color: #927658;
          padding: 10px 20px;
          font-size: 12px;
        }

        .music-button:hover {
          color: white;
        }

        .music-error {
          color: #a45f59;
          font-size: 11px;
          margin-top: 12px;
        }

        .bottom-caption {
          font-size: 9px;
          letter-spacing: 3px;
          color: white;
          text-align: center;
          text-shadow: 0 1px 8px rgba(0,0,0,0.3);
        }

        .reveal {
          opacity: 0;
          animation: appear 0.9s ease forwards;
        }

        .delay-1 { animation-delay: 0.15s; }
        .delay-2 { animation-delay: 0.5s; }
        .delay-3 { animation-delay: 1s; }
        .delay-4 { animation-delay: 1.6s; }

        @keyframes appear {
          from {
            opacity: 0;
            transform: translateY(18px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @media (max-width: 390px) {
          .love-overlay {
            padding: 20px 14px;
          }

          .letter-card {
            min-height: 490px;
            padding: 28px 20px;
          }

          .card-top {
            letter-spacing: 3px;
          }

          .letter-card h1 {
            font-size: 39px;
          }
        }


        /* 모바일 화면 잘림 방지 */
        @media (max-width: 600px) {
          .love-page {
            min-height: 100vh;
            min-height: 100svh;
            height: auto;
            overflow-x: clip;
            overflow-y: visible;
          }

          .love-overlay {
            width: 100%;
            min-height: 100svh;
            height: auto;
            padding: 24px 14px max(28px, env(safe-area-inset-bottom));
            justify-content: center;
            transform: none;
            gap: 14px;
          }

          .letter-card {
            width: 100%;
            max-width: 280px;
            min-height: 0;
            flex-shrink: 0;
          }

          .bottom-caption {
            flex-shrink: 0;
            margin-bottom: 8px;
          }
        }

        @media (max-height: 650px) {
          .love-overlay {
            justify-content: center;
            transform: none;
            padding-top: 16px;
          }

          .letter-card {
            min-height: 0;
          }
        }



        /* 모바일 3D 초원 배경 잘림 방지 */
        @media (max-width: 600px) {
          .meadow-background {
            position: fixed;
            inset: 0;
            width: 100%;
            height: 100vh;
            height: 100dvh;
            transform: none;
          }

          .meadow-background > * {
            width: 100%;
            height: 100%;
          }
        }

        .author-overlay {
          position: relative;
          z-index: 1;
          min-height: 100svh;
          width: 100%;
          padding: 40px 18px;
          display: grid;
          grid-template-columns: minmax(0, 520px) 62px;
          align-items: center;
          justify-content: center;
          column-gap: 20px;
        }

        .author-card {
          grid-column: 1;
          grid-row: 1;
          width: 100%;
          min-width: 0;
        }

        .author-overlay .location-button {
          grid-column: 2;
          grid-row: 1;
        }

        @media (max-width: 600px) {
          .author-overlay {
            grid-template-columns: minmax(0, 1fr) 42px;
            column-gap: 8px;
            padding: 24px 14px;
          }

          .author-overlay .location-button {
            width: 42px;
            height: 42px;
          }
        }

        @media (max-width: 360px) {
          .author-overlay {
            grid-template-columns: minmax(0, 1fr) 36px;
            column-gap: 6px;
            padding-left: 10px;
            padding-right: 10px;
          }

          .author-overlay .location-button {
            width: 36px;
            height: 36px;
          }
        }

        .author-card {
          width: 100%;
          max-width: 520px;
          padding: 34px 28px;
          border: 1px solid rgba(181, 146, 91, 0.55);
          border-radius: 8px;
          background: linear-gradient(145deg, #fffdf6, #f8efdf);
          box-shadow: 0 25px 70px rgba(57, 37, 28, 0.22);
          color: #594638;
        }

        .author-kicker {
          color: #a58b65;
          font-size: 10px;
          letter-spacing: 4px;
          text-align: center;
        }

        .author-card h1 {
          margin: 24px 0 12px;
          text-align: center;
          font-family: Georgia, serif;
          font-size: 25px;
          font-weight: 400;
        }
        @media (max-width: 600px) {
          .author-card h1 {
            font-size: 21px;
            line-height: 1.35;
          }
        }

        .author-description {
          margin: 0 0 30px;
          color: #927e6c;
          font-size: 13px;
          line-height: 1.7;
          text-align: center;
        }

        .author-card label {
          display: block;
          margin: 18px 0 9px;
          color: #705747;
          font-size: 13px;
        }

        .author-input,
        .author-textarea,
        .generated-link input {
          width: 100%;
          padding: 13px 14px;
          border: 1px solid #dfd0bb;
          border-radius: 5px;
          background: rgba(255,255,255,0.72);
          color: #594638;
          font: inherit;
          font-size: 14px;
          outline: none;
        }

        .author-input:focus,
        .author-textarea:focus {
          border-color: #a68963;
        }

        .author-textarea {
          min-height: 180px;
          resize: vertical;
          line-height: 1.8;
        }

        .author-input::placeholder,
        .author-textarea::placeholder {
          color: #b9aa99;
          opacity: 1;
        }

        .author-submit,
        .generated-link button {
          width: 100%;
          margin-top: 22px;
          padding: 13px 18px;
          border: 1px solid #a68963;
          border-radius: 6px;
          background: #7c624e;
          color: #fdfbf7;
          font-size: 14px;
          cursor: pointer;
        }

        .author-submit:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }

        .generated-link {
          margin-top: 24px;
          padding-top: 20px;
          border-top: 1px solid #dfd0bb;
        }

        .generated-link p {
          color: #705747;
          font-size: 14px;
        }

        .generated-link input {
          font-size: 11px;
        }

        .generated-link span {
          display: block;
          margin-top: 10px;
          color: #927e6c;
          font-size: 12px;
          text-align: center;
        }

        @media (max-width: 600px) {
          .author-overlay {
            padding: 24px 14px;
          }

          .author-card {
            padding: 28px 20px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          *,
          *::before,
          *::after {
            animation-duration: 0.01ms !important;
            transition-duration: 0.01ms !important;
          }
        }

        /* 편지지는 화면 정중앙에 고정하고 버튼은 오른쪽에 배치 */
        .author-overlay {
          display: flex !important;
          align-items: center;
          justify-content: center;
        }

        .author-overlay > .author-card {
          width: min(520px, calc(100vw - 110px));
          max-width: 520px;
          flex: none;
          margin: 0;
        }

        .author-overlay > .location-button {
          position: absolute;
          left: calc(50% + min(260px, calc((100vw - 110px) / 2)) + 20px);
          right: auto;
          top: 50%;
          transform: translateY(-50%);
        }

        .author-overlay > .location-button:hover {
          transform: translateY(-50%) scale(1.08);
        }

        .author-overlay > .location-button:active {
          transform: translateY(-50%) scale(0.96);
        }

        @media (max-width: 600px) {
          .author-overlay > .location-button {
            left: calc(50% + min(260px, calc((100vw - 110px) / 2)) + 12px);
            width: 42px;
            height: 42px;
          }
        }

      `}</style>
    </main>
  );
}
