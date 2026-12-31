// 민철보드 - 오프라인 지원 서비스 워커
// v43: 보드판 '1 사진 불러오기' 썸네일을 드래그해 사진 순서 변경 — 폰(터치)은 약 220ms 길게 누르면 드래그 시작(그 전에는 가로 스크롤·탭 그대로), PC 마우스는 움직이면 바로 드래그. 드래그 중 썸네일 들림·놓일 자리 점선 강조·순번 배지 즉시 갱신, 사진별 내용·주석·파일명이 사진과 함께 이동하고 선택 사진·임시저장 순서 유지
// v42: 사진 대지 '보드판 사진 가져오기'를 원본 사진+boardMeta 분리 저장으로 바꿔 확대·이동 시 주석(동그라미·글자)은 사진과 함께 커지고 보드판 표(위치·담당·내용·일자)는 칸 모서리에 고정(미리보기·PDF·사진·엑셀·임시저장 동일), 가져오기 버튼 아래 작은 안내문 추가
// v41: PC(>=880px) 사진 대지 2단(왼쪽 430px 편집·저장 열 + 오른쪽 sticky 미리보기 70vh·전체 폭) + PC 문구('🖼 사진 여러 장 선택'·드래그 안내) + 사진 대지 탭 파일 끌어다 놓기 추가, 모바일(<880px) 40vh·세로 배치 유지
// v40: 데스크톱(마우스·정밀 포인터)에서 '📷 사진 바로 찍기'·'찍은 원본도 폰에 저장'·카톡 공유 버튼(보드판 2개, 사진 대지 #sheetShareRow) 숨김(터치 기기에서는 표시)
// v39: PC(>=880px) 2단 레이아웃 복구 — main은 1단으로 두고 #boardTab 내부를 430px + 1fr 2단 grid로(상단 탭·복구 배너·사진 대지는 전체 폭), 사진 대지는 가운데 760px 유지
// v38: 사진 대지 미리보기를 40vh 이하로 줄여(비율 유지·가운데) 작은 폰에서 미리보기와 편집 패널이 한 화면에 보이게, 저장·공유 행을 편집 패널 아래로 이동, 사진 추가 직후 미리보기 위치로 한 번 부드럽게 스크롤
// v37: 320px 초소형 화면에서 설명 입력 바로 위 미니 바의 사진 번호가 말줄임(1 / …)되지 않게 간격·버튼 여백 축소
// v36: 엑셀 시트 XML에서 잘못된 pageSetup 속성(fitToPage)을 빼고 pageMargins→pageSetup 순서로 바로잡아 호환 프로그램에서도 오류 없이 열리게
// v35: 엑셀 저장 시 1열 분할(1장·2분할)에 생기던 단일 셀 병합(A1:A1) 제거 — 제목이 있는 엑셀 파일이 엑셀에서 깨진 파일로 잡히지 않게
// v34: 사진을 넣으면 첫 사진 편집 패널 자동 열기, 상단 썸네일 클릭으로 사진 선택·페이지 자동 이동(선택 썸네일 파란 테두리), 핀치 줌 시작 간격 20px 미만이면 무시
// v33: 확대/축소 슬라이더 기본 상시 노출(슬림 행), '찍은 원본도 폰에 저장' 체크박스(기본 ON·기억), 임시저장 복구 배너(이어서 하기/새로 시작), 자판 위 설명 입력 독 고정(visualViewport)
// v32: 사진 대지 갤러리 전용 분리 유지 + 🗑 비우기 버튼·📋 보드판 사진 가져오기(수동) 버튼 추가, 하단 조절 바를 4줄로 압축(미니 바 48px·설명·라벨·순서/🔍 확대 토글, 확대 슬라이더는 접기/펼치기)
// v31: 사진 대지가 보드판 사진(photos)을 자동으로 끌어오지 않고 갤러리에서 고른 사진(sheetPhotos)만 사용하도록 분리(빈 상태 안내·버튼 비활성/미리보기 숨김 정리)
// v30: 사진 대지 설명 입력칸 바로 위에 현재 선택 사진 미니 바(썸네일·순번·◀ 이전/다음 ▶) 추가, 입력 중 자판 유지·Enter로 다음 사진 이동, 순서 바꾸기와 라벨 구분 + 360px에서 썸네일 5장 이상일 때 가로 밀림 수정
// v29: 직접 촬영 원본 즉시 자동 저장(민철보드_원본_YYYYMMDD_HHMMSS.jpg) + IndexedDB 자동 임시저장·재실행 시 자동 복구
// v28: 사진 대지 실무 기능 5종 — 제목 아래 구분선, 2장 이상 하단 페이지 번호, 사진별 한 줄 설명+[작업 전/중/후] 빠른 라벨, 사진 순서 변경(◀ 앞/뒤 ▶), 최근 쓴 제목 칩(최대 4개)
// v27: 사진 대지 1줄 제목을 2줄 고정 영역의 세로 가운데에 배치(위·아래 여백 대칭, 사진 시작 위치는 그대로)
// v26: 360px 등 좁은 화면에서 사진 대지 가로 넘침 제거(html/body overflow-x:clip, grid/flex min-width:0, 확대 슬라이더·썸네일 줄 보정)
// v25: 사진 대지 저장 행을 공유 행과 같은 2칸 구조(형식 select + 💾 저장하기)로 통일, 선택값 기억
// v24: 사진 대지 상단 컨트롤을 설정(분할·용지·세로/가로 + 사진 맞춤) / 저장 3종 3등분 / 공유 형식+공유하기 짝꿍 3단으로 정리
// v23: 사진 대지 제목 고정 크기 확대(약 79px)·여백 56·2줄 높이 고정(사진 시작 위치 일관) + Enter·자동 줄바꿈
// v22: 사진 대지 제목은 줄 수가 늘어도 글자 크기를 줄이지 않음(가장 긴 줄 폭 넘을 때만 축소)
// v21: 사진 대지 제목 줄바꿈(Enter)·폭에 맞춘 가변 큰 글자·여백 56 복원, 상단 탭 양옆 꽉 차게 1:1
// v20: 탭·안내 이름을 '사진 대지'로 변경
// v17: 사진 대지 제목 가변 크기(꽉 차게) + 여백 축소(margin 56, gap 24, 하단 대칭)
// v16: 사진 대지 미리보기 사진 맞춤을 항상 '꽉 채우기'로 시작, 축소 최소 0.2 유지(칸 선택·확대 슬라이더 포함)
// v6: 하위 앱(/MinCheol/notice/) 요청은 건드리지 않음 + 캐시 정리는 자기 캐시만
// v5: 앱 이름을 '민철보드'로 변경, 캐시 이름 갱신
// v3: HTML(index.html/루트)은 네트워크 우선으로 최신 버전을 먼저 받고, 오프라인일 때만 캐시 사용
//     manifest/icon 같은 정적 자산은 기존처럼 캐시 우선
const CACHE_NAME = 'mincheol-board-v43';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.all(ASSETS.map((url) =>
        // HTTP 캐시를 건너뛰고 네트워크에서 새 파일을 받아 둔다
        fetch(new Request(url, { cache: 'reload' }))
          .then((res) => (res && res.ok ? cache.put(url, res) : null))
          .catch(() => null)
      )))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        // 같은 도메인의 하위 앱 캐시(ddakddak-notice-*)는 지우지 않는다
        keys.filter((key) => key.startsWith('mincheol-board-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (!req.url.startsWith(self.location.origin)) return;

  const url = new URL(req.url);
  const scopePath = new URL(self.registration.scope).pathname;
  // 하위 앱(/MinCheol/notice/ 등)은 자기 서비스워커가 처리하도록 그대로 넘긴다
  if (!url.pathname.startsWith(scopePath)) return;
  if (url.pathname.startsWith(scopePath + 'notice/')) return;
  const isHTML = req.mode === 'navigate' ||
    url.pathname === scopePath ||
    url.pathname === scopePath + 'index.html';

  if (isHTML) {
    // 네트워크 우선: 최신 HTML을 받아 캐시에 넣고, 실패(오프라인)하면 캐시로 대체
    event.respondWith(
      fetch(req.url, { cache: 'no-cache' })
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put('./', copy.clone());
              cache.put('./index.html', copy);
            });
            return res;
          }
          return caches.match(req, { ignoreSearch: true })
            .then((cached) => cached || res);
        })
        .catch(() => caches.match(req, { ignoreSearch: true })
          .then((cached) => cached || caches.match('./index.html'))
          .then((cached) => cached || caches.match('./'))
        )
    );
    return;
  }

  // 정적 자산은 캐시 우선, 실패 시 네트워크 → 성공 시 캐시에 저장
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      }).catch(() => new Response('오프라인 상태입니다.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }));
    })
  );
});
