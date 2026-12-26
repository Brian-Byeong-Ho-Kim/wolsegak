// 쿠팡 파트너스 3종 제휴 섹션 — 메인(public/index.html의 #moveChecklistCard)과 같은 마크업·문구.
// 학교(/u/)·동네(/dong/)·역(/station/) 페이지 템플릿이 함께 쓴다.
// 링크나 문구를 바꿀 때는 이 파일만 고치면 네 곳이 같이 바뀐다(스타일은 scripts/u.css, public/station/station.css).
// 파트너스 ID: AF4024726 · 대가성 문구는 공정위 표시광고 심사지침상 필수라 지우지 않는다.

export const AFFILIATE_ITEMS = [
  {
    href: 'https://link.coupang.com/a/jLm8D6Eh5g',
    title: '🔐 휴대용 문 잠금장치',
    desc: '문틈에 끼워 안쪽에서 한 번 더 잠그는 보조 잠금장치 — 원룸·오피스텔 필수',
  },
  {
    href: 'https://link.coupang.com/a/jLm2xHAvOC',
    title: '🚿 녹물 제거 샤워기 필터',
    desc: '오래된 배관의 녹물·불순물을 걸러 주는 샤워기와 리필 필터',
  },
  {
    href: 'https://link.coupang.com/a/jLm4kLlKBU',
    title: '🛏️ 원룸 토퍼 매트리스',
    desc: '바닥이나 기본 매트리스 위에 까는 접이식 토퍼로 냉기·허리 부담 줄이기',
  },
];

export const AFFILIATE_FTC = '※ 이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.';

export const affiliateSection = ({ heading = '이 방 계약했다면, 이사 전 챙길 것', badge = '자취 필수템' } = {}) => `<section class="card affCard" aria-label="계약·이사 준비 제휴 추천">
  <div class="aff-head">
    <h2><i class="ic ic-wallet" aria-hidden="true"></i> ${heading}</h2>
    <span class="aff-badge">${badge}</span>
  </div>
  <p class="aff-note">자취방 계약 직후 많이 찾는 것들만 골랐어요. 눌러서 쿠팡에서 바로 살펴보세요.</p>

  <p class="aff-ftc">${AFFILIATE_FTC}</p>
  <p class="aff-note" style="margin-top:4px"><a href="/checklist/"><b>📋 자취방 입주 체크리스트 전체 보기 →</b></a> 계약 직후·입주 날·첫 주에 챙길 것 26가지</p>

  <div class="aff-grid">
${AFFILIATE_ITEMS.map(it => `    <a class="aff-item" href="${it.href}" target="_blank" rel="sponsored noopener noreferrer">
      <div class="aff-info">
        <div class="aff-title">${it.title}</div>
        <p class="aff-desc">${it.desc}</p>
      </div>
      <span class="aff-cta">쿠팡에서 보기</span>
    </a>`).join('\n')}
  </div>
</section>`;
