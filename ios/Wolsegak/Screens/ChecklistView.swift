import SwiftUI

struct ChecklistView: View {
    struct Item: Identifiable { let id: String; let title: String; let note: String }
    struct Prod: Identifiable { let id: String; let emoji: String; let title: String; let desc: String; let price: String; let url: String; let tag: String? }
    // 꼭 할 일: 서류·안전 점검
    static let tasks: [Item] = [
        Item(id: "s1", title: "전입신고 · 확정일자", note: "이사한 날 바로, 주민센터나 정부24에서"),
        Item(id: "s2", title: "현관 도어락 비밀번호 바꾸기", note: "이전 세입자 번호 그대로인지 확인"),
        Item(id: "s3", title: "창문 잠금장치 점검", note: "저층이면 방범창도 확인"),
        Item(id: "s4", title: "화재경보기 · 소화기 위치", note: "작동 버튼을 한 번 눌러 보기"),
        Item(id: "s5", title: "집 상태 사진 찍어 두기", note: "벽지·바닥 흠집은 퇴실 분쟁 대비"),
        Item(id: "s6", title: "가스 · 전기 명의 변경", note: "도시가스 고객센터에 전화"),
        Item(id: "d3", title: "인터넷 설치 예약", note: "입주 2~3일 전에 미리"),
    ]
    // 웹 /checklist/ 와 같은 준비물 26가지
    static let products: [(name: String, items: [Prod])] = [
        ("계약 직후", [
            Prod(id: "p_lock", emoji: "🔐", title: "휴대용 문 잠금장치", desc: "문틈에 끼워 안쪽에서 한 번 더 잠가요. 공구·구멍 없이 쓰고 이사 갈 때 가져가요.", price: "약 14,010원", url: "https://link.coupang.com/a/jLm8D6Eh5g", tag: nil),
            Prod(id: "p_window", emoji: "🪟", title: "창문 잠금 스토퍼", desc: "저층·복도 쪽 창문이 끝까지 열리지 않게 고정해요. 4개 묶음.", price: "약 9,900원", url: "https://link.coupang.com/a/jMPXEPCKxU", tag: nil),
            Prod(id: "p_sensor", emoji: "💡", title: "무선 LED 센서등", desc: "현관·복도가 어두우면 붙이기만 하면 돼요. 사람이 오면 자동으로 켜져요.", price: "약 13,000원", url: "https://link.coupang.com/a/jMPRRoX1d6", tag: nil),
            Prod(id: "p_extinguisher", emoji: "🧯", title: "가정용 소화기 3.3kg", desc: "원룸은 주방과 침대가 가까워요. 현관 근처에 하나 두세요.", price: "약 18,000원", url: "https://link.coupang.com/a/jMQmCCAfE4", tag: nil)
        ]),
        ("입주 날", [
            Prod(id: "p_mop", emoji: "🧹", title: "막대걸레 + 물걸레 청소포", desc: "짐 넣기 전 바닥 청소용. 원룸은 청소기보다 이게 먼저예요.", price: "약 9,990원", url: "https://link.coupang.com/a/jMP4SCgIyy", tag: nil),
            Prod(id: "p_multitap", emoji: "🔌", title: "개별 스위치 멀티탭 4구", desc: "원룸은 콘센트가 부족해요. 쓰지 않는 기기는 스위치로 대기전력을 끊어요.", price: "약 11,350원", url: "https://link.coupang.com/a/jMPVBcqUOy", tag: nil),
            Prod(id: "p_bulb", emoji: "💡", title: "LED 전구 3개", desc: "나간 전구가 그대로인 방이 많아요. 입주 날 바로 갈아 끼워요(규격 확인).", price: "약 7,240원", url: "https://link.coupang.com/a/jMPZsLju0q", tag: nil),
            Prod(id: "p_shower", emoji: "🚿", title: "녹물 제거 샤워기 + 필터", desc: "오래된 건물은 처음 물을 틀면 녹물이 나와요. 필터 색으로 물 상태도 보여요.", price: "약 29,800원", url: "https://link.coupang.com/a/jLm2xHAvOC", tag: nil),
            Prod(id: "p_plunger", emoji: "🪠", title: "뚫어뻥 + 케이스", desc: "막히고 나서 사러 가면 늦어요. 이사 첫날 하나 두세요.", price: "약 7,910원", url: "https://link.coupang.com/a/jMP3YARU1Q", tag: nil),
            Prod(id: "p_trap", emoji: "🕳️", title: "하수구 냄새 차단 트랩", desc: "욕실 하수구 냄새·날벌레가 올라오는 걸 막아요. 끼우기만 하면 돼요.", price: "약 24,400원", url: "https://link.coupang.com/a/jMP2AYzJn2", tag: nil),
            Prod(id: "p_driver", emoji: "🪛", title: "미니 드라이버 8종", desc: "가구 조립·나사 조이기에 꼭 한 번은 필요해요.", price: "약 3,480원", url: "https://link.coupang.com/a/jMQnoOg3MG", tag: nil)
        ]),
        ("첫 주", [
            Prod(id: "p_topper", emoji: "🛏️", title: "접이식 메모리폼 토퍼", desc: "옵션 매트리스가 낡았거나 바닥에서 잘 때 냉기·허리 부담을 줄여요.", price: "약 39,600원", url: "https://link.coupang.com/a/jLm4kLlKBU", tag: nil),
            Prod(id: "p_curtain", emoji: "🌙", title: "붙이는 암막 커튼", desc: "못·레일 없이 붙여요. 옆 건물과 가까운 원룸에서 사생활 보호에도 좋아요.", price: "약 6,800원", url: "https://link.coupang.com/a/jMP5WDUuNE", tag: nil),
            Prod(id: "p_hanger", emoji: "👕", title: "스탠드 행거", desc: "붙박이장이 작은 방에서 옷 걸 자리를 바로 만들어요.", price: "약 11,990원", url: "https://link.coupang.com/a/jMP6whHIpU", tag: nil),
            Prod(id: "p_box", emoji: "📦", title: "대용량 리빙박스 2개", desc: "계절 옷·이불을 넣어 침대 밑이나 옷장 위에 쌓아요.", price: "약 10,620원", url: "https://link.coupang.com/a/jMP7be8nIq", tag: nil),
            Prod(id: "p_rack", emoji: "🧺", title: "접이식 빨래 건조대", desc: "베란다가 없는 원룸도 접어서 세워 둘 수 있어요.", price: "약 12,450원", url: "https://link.coupang.com/a/jMP7TnbUui", tag: nil),
            Prod(id: "p_kettle", emoji: "🫖", title: "스테인리스 전기포트 1L", desc: "컵라면·커피·젖병 소독까지. 자취 첫 가전으로 많이 사요.", price: "약 21,800원", url: "https://link.coupang.com/a/jMP8U4ICjY", tag: nil),
            Prod(id: "p_rice", emoji: "🍚", title: "미니 전기밥솥(찜기 포함)", desc: "1~3인용이라 원룸 주방에 둬도 자리를 적게 차지해요.", price: "약 24,900원", url: "https://link.coupang.com/a/jMP9rZtPrg", tag: nil)
        ]),
        ("방 문제별", [
            Prod(id: "p_draft", emoji: "🌬️", title: "우레탄 문풍지", desc: "창문·현관 틈으로 들어오는 찬바람을 막아요. 붙였다 떼도 자국이 적어요.", price: "약 3,650원", url: "https://link.coupang.com/a/jMP90n7F7c", tag: "외풍·추움"),
            Prod(id: "p_bubble", emoji: "🫧", title: "창문 단열 뽁뽁이", desc: "홑창·오래된 샷시라면 겨울 난방비가 확 달라져요.", price: "약 9,680원", url: "https://link.coupang.com/a/jMQawIGUGO", tag: "외풍·추움"),
            Prod(id: "p_ebed", emoji: "♨️", title: "전기요 싱글", desc: "난방이 약한 방에서 보일러보다 적은 전기로 잠자리를 데워요.", price: "약 45,900원", url: "https://link.coupang.com/a/jMQbP7xkWG", tag: "외풍·추움"),
            Prod(id: "p_mold", emoji: "🧽", title: "바르는 곰팡이 제거제", desc: "욕실 실리콘·창틀의 검은 곰팡이에 발라 두면 돼요.", price: "약 5,310원", url: "https://link.coupang.com/a/jMP1qBXDBA", tag: "곰팡이·결로"),
            Prod(id: "p_damp", emoji: "💧", title: "옷장용 습기제거제 8개", desc: "북향·반지하·저층은 옷장 안부터 곰팡이가 생겨요.", price: "약 11,960원", url: "https://link.coupang.com/a/jMQdbacmjs", tag: "곰팡이·결로"),
            Prod(id: "p_dehum", emoji: "🌫️", title: "컴팩트 저소음 제습기", desc: "결로가 심한 방이나 장마철 빨래 말릴 때 써요.", price: "약 31,990원", url: "https://link.coupang.com/a/jMQfcAPvfE", tag: "곰팡이·결로"),
            Prod(id: "p_earplug", emoji: "🤫", title: "수면 이어플러그 15쌍", desc: "벽이 얇은 원룸에서 옆방·도로 소음에 잠을 설칠 때.", price: "약 10,480원", url: "https://link.coupang.com/a/jMQexpzEfk", tag: "방음 약함"),
            Prod(id: "p_screen", emoji: "🦟", title: "방충망 보수 테이프", desc: "찢어진 방충망을 집주인 수리 전에 바로 막아요.", price: "약 5,500원", url: "https://link.coupang.com/a/jMQl2QTMQe", tag: "벌레"),
            Prod(id: "p_trap", emoji: "🕳️", title: "하수구 냄새 차단 트랩", desc: "욕실 하수구 냄새·날벌레가 올라오는 걸 막아요. 끼우기만 하면 돼요.", price: "약 24,400원", url: "https://link.coupang.com/a/jMP2AYzJn2", tag: "벌레")
        ]),
    ]

    static var tabs: [String] { ["꼭 할 일"] + products.map(\.name) }

    @EnvironmentObject private var store: LocalStore
    @Environment(\.openURL) private var openURL
    @State private var stage = 0

    var body: some View {
        let prodIds = Set(Self.products.flatMap { $0.items.map(\.id) })
        let pDone = prodIds.filter { store.checked.contains($0) }.count
        let tDone = Self.tasks.filter { store.checked.contains($0.id) }.count
        ScrollView {
            VStack(alignment: .leading, spacing: 10) {
                VStack(alignment: .leading, spacing: 8) {
                    Text("준비물 \(pDone) / \(prodIds.count) · 할 일 \(tDone) / \(Self.tasks.count)").font(.headline)
                    ProgressView(value: Double(pDone + tDone), total: Double(prodIds.count + Self.tasks.count)).tint(Theme.brand)
                    Text("체크한 건 이 폰에 저장돼요. 가격은 참고값이라 바뀔 수 있어요.").font(.footnote).foregroundStyle(Theme.sub)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .card()
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 6) {
                        ForEach(Self.tabs.indices, id: \.self) { i in
                            Button { stage = i } label: {
                                Text(Self.tabs[i]).font(.subheadline.bold())
                                    .padding(.horizontal, 14).padding(.vertical, 8)
                                    .background(stage == i ? Theme.ink : Color.white, in: Capsule())
                                    .foregroundStyle(stage == i ? Color.white : Theme.ink)
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
                if stage == 0 {
                    ForEach(Self.tasks) { row($0.id, emoji: nil, title: $0.title, note: $0.note, prod: nil) }
                } else {
                    let items = Self.products[stage - 1].items
                    ForEach(Array(items.enumerated()), id: \.offset) { i, p in
                        if let t = p.tag, i == 0 || items[i - 1].tag != t {
                            Text(t).font(.subheadline.bold()).foregroundStyle(Theme.brand).padding(.top, 6)
                        }
                        row(p.id, emoji: p.emoji, title: p.title, note: p.desc, prod: p)
                    }
                    Text("※ 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.")
                        .font(.footnote).foregroundStyle(Theme.sub)
                }
                Button { if let u = URL(string: "https://wolsegak.com/checklist/") { openURL(u) } } label: {
                    Text("예산별 묶음 보기 →").font(.subheadline.bold()).foregroundStyle(Theme.brand)
                }
                .padding(.vertical, 10)
            }
            .padding(20)
        }
        .background(Theme.bg)
        .navigationTitle("입주 체크리스트").homeButton()
        .navigationBarTitleDisplayMode(.inline)
    }

    private func row(_ id: String, emoji: String?, title: String, note: String, prod: Prod?) -> some View {
        let on = store.checked.contains(id)
        return HStack(spacing: 12) {
            Button { store.toggle(id) } label: {
                HStack(spacing: 12) {
                    Image(systemName: on ? "checkmark.square.fill" : "square").font(.title2)
                        .foregroundStyle(on ? Theme.brand : Theme.sub)
                    if let e = emoji { Text(e).font(.title2) }
                    VStack(alignment: .leading, spacing: 2) {
                        Text(title).font(.body.bold()).foregroundStyle(on ? Theme.sub : Theme.ink)
                        Text(note).font(.footnote).foregroundStyle(Theme.sub)
                    }
                    Spacer(minLength: 0)
                }
                .multilineTextAlignment(.leading)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityAddTraits(on ? .isSelected : [])
            if let p = prod {
                Button { if let u = URL(string: p.url) { openURL(u) } } label: {
                    VStack(spacing: 2) {
                        Text(p.price.replacingOccurrences(of: "약 ", with: "")).font(.caption.bold()).foregroundStyle(Theme.ink)
                        Text("쿠팡 보기").font(.caption2).foregroundStyle(Theme.brand)
                    }
                    .padding(.horizontal, 10).padding(.vertical, 6)
                    .background(Theme.brand.opacity(0.1), in: RoundedRectangle(cornerRadius: 10))
                }
                .buttonStyle(.plain)
            }
        }
        .card(14)
    }
}
