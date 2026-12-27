import SwiftUI

struct MyView: View {
    @EnvironmentObject private var store: LocalStore
    @EnvironmentObject private var router: Router
    @State private var opened: JudgeResult?
    @State private var loading: UUID?
    @State private var failed = false

    private func link(_ path: String) -> URL { SiteData.site.appendingPathComponent(path) }

    var body: some View {
        NavigationStack {
            List {

                Section("내 계정") {
                    NavigationLink { LoginView() } label: { Label("로그인", systemImage: "person.crop.circle") }
                    NavigationLink { WebScreen(title: "마이페이지", path: "/me/") } label: { Label("마이페이지", systemImage: "person.text.rectangle") }
                    NavigationLink { WebScreen(title: "내 조건 지도", path: "/me/map/") } label: { Label("내 조건 지도", systemImage: "map") }
                }
                Section("자취 도구") {
                    NavigationLink { WebScreen(title: "청년 첫 독립 도우미", path: "/youth/") } label: { Label("청년 첫 독립 도우미 · 월세 지원", systemImage: "graduationcap") }
                    NavigationLink { GuideListView() } label: { Label("계약·자취 가이드", systemImage: "doc.text") }
                    NavigationLink { ChecklistView() } label: { Label("입주 체크리스트", systemImage: "checklist") }
                    NavigationLink { WebScreen(title: "동네별 시세", path: "/dong/") } label: { Label("서울 동네별 시세", systemImage: "building.2") }
                }
                Section {
                    if store.history.isEmpty {
                        VStack(alignment: .leading, spacing: 8) {
                            Text("아직 비교한 방이 없어요").foregroundStyle(Theme.sub)
                            Button("첫 방 비교해 보기 →") { router.tab = .compare }.font(.subheadline.bold())
                        }.padding(.vertical, 4)
                    }
                    ForEach(store.history) { item in
                        Button { open(item) } label: { row(item) }.disabled(loading != nil)
                    }
                    .onDelete { offsets in
                        let items = offsets.map { store.history[$0] }
                        for item in items { store.remove(item) }
                    }
                } header: { Text("최근 비교") } footer: { Text("이 폰에만 저장돼요. 밀어서 지울 수 있어요.") }
                Section("더 보기") {
                    NavigationLink { WebScreen(title: "업데이트 소식", path: "/updates/") } label: { Label("업데이트 소식", systemImage: "sparkles") }
                    NavigationLink { WebScreen(title: "이용약관", path: "/terms/") } label: { Text("이용약관") }
                    NavigationLink { WebScreen(title: "개인정보처리방침", path: "/privacy/") } label: { Text("개인정보처리방침") }
                    Link("문의하기", destination: URL(string: "mailto:support@wolsegak.com")!)
                }
            }
            .scrollContentBackground(.hidden)
            .background(Theme.bg)
            .navigationTitle("MY").homeButton()
            .navigationDestination(item: $opened) { ResultView(result: $0) }
            .alert("데이터를 불러오지 못했어요", isPresented: $failed) { Button("확인", role: .cancel) {} }
        }
    }

    private func row(_ item: HistoryItem) -> some View {
        HStack(spacing: 10) {
            VerdictBadge(verdict: item.verdict)
            VStack(alignment: .leading, spacing: 2) {
                Text(item.input.place).font(.subheadline.bold())
                Text(item.input.jeonse ? "전세 \(Fmt.won(item.input.deposit))" : "\(Fmt.n(item.input.deposit)) / \(Fmt.n(item.input.rent))")
                    .font(.footnote).foregroundStyle(Theme.sub)
            }
            Spacer()
            if loading == item.id { ProgressView() } else {
                Text(item.date, format: .dateTime.month().day()).font(.caption).foregroundStyle(Theme.sub)
            }
        }
        .foregroundStyle(Theme.ink)
    }

    private func open(_ item: HistoryItem) {
        loading = item.id
        Task {
            defer { loading = nil }
            do {
                let deals = try await SiteData.shared.deals(item.input.sgg)
                opened = await Task.detached { Judge.run(item.input, deals: deals) }.value
            } catch { failed = true }
        }
    }
}
