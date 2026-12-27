import SwiftUI

struct ChecklistView: View {
    struct Item: Identifiable { let id: String; let title: String; let note: String }
    static let stages: [(name: String, items: [Item])] = [
        ("계약 직후", [
            Item(id: "s2", title: "현관 도어락 비밀번호 바꾸기", note: "이전 세입자 번호 그대로인지 확인"),
            Item(id: "s3", title: "창문 잠금장치 점검", note: "저층이면 방범창도 확인"),
            Item(id: "s4", title: "화재경보기 · 소화기 위치", note: "작동 버튼을 한 번 눌러 보기"),
            Item(id: "s5", title: "집 상태 사진 찍어 두기", note: "벽지·바닥 흠집은 퇴실 분쟁 대비"),
            Item(id: "s6", title: "가스 · 전기 명의 변경", note: "도시가스 고객센터에 전화"),
        ]),
        ("입주 날", [
            Item(id: "s1", title: "전입신고 · 확정일자", note: "이사한 날 바로, 주민센터나 온라인에서"),
            Item(id: "d1", title: "샤워기 필터 · 수압 확인", note: "녹물이 나오면 집주인에게 바로"),
            Item(id: "d2", title: "멀티탭 · 전구", note: "콘센트 위치 먼저 보기"),
            Item(id: "d3", title: "인터넷 설치 예약", note: "입주 2~3일 전에 미리"),
        ]),
        ("첫 주", [
            Item(id: "w1", title: "암막커튼", note: "해 드는 방향 확인 후"),
            Item(id: "w2", title: "제습기 또는 제습제", note: "반지하·북향 방이면 필수"),
        ]),
    ]

    @EnvironmentObject private var store: LocalStore
    @State private var stage = 0

    var body: some View {
        let all = Self.stages.flatMap(\.items)
        let done = all.filter { store.checked.contains($0.id) }.count
        ScrollView {
            VStack(spacing: 10) {
                VStack(alignment: .leading, spacing: 8) {
                    Text("\(done) / \(all.count) 완료").font(.headline)
                    ProgressView(value: Double(done), total: Double(all.count)).tint(Theme.brand)
                    Text("체크한 건 이 폰에 저장돼요").font(.footnote).foregroundStyle(Theme.sub)
                }
                .card()
                Picker("시기", selection: $stage) {
                    ForEach(Self.stages.indices, id: \.self) { Text(Self.stages[$0].name).tag($0) }
                }
                .pickerStyle(.segmented)
                ForEach(Self.stages[stage].items) { row($0) }
            }
            .padding(20)
        }
        .background(Theme.bg)
        .navigationTitle("입주 체크리스트").homeButton()
        .navigationBarTitleDisplayMode(.inline)
    }

    private func row(_ item: Item) -> some View {
        let on = store.checked.contains(item.id)
        return Button { store.toggle(item.id) } label: {
            HStack(spacing: 12) {
                Image(systemName: on ? "checkmark.square.fill" : "square").font(.title2)
                    .foregroundStyle(on ? Theme.brand : Theme.sub)
                VStack(alignment: .leading, spacing: 2) {
                    Text(item.title).font(.body.bold()).foregroundStyle(on ? Theme.sub : Theme.ink)
                    Text(item.note).font(.footnote).foregroundStyle(Theme.sub)
                }
                Spacer()
            }
            .multilineTextAlignment(.leading)
            .card(14)
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(on ? .isSelected : [])
    }
}
