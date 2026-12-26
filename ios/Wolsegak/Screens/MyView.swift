import SwiftUI

struct MyView: View {
    @EnvironmentObject private var store: LocalStore
    @State private var opened: JudgeResult?
    @State private var loading: UUID?
    @State private var failed = false

    private func link(_ path: String) -> URL { SiteData.site.appendingPathComponent(path) }

    var body: some View {
        NavigationStack {
            List {
                Section {
                    if store.history.isEmpty { Text("아직 비교한 방이 없어요").foregroundStyle(Theme.sub) }
                    ForEach(store.history) { item in
                        Button { open(item) } label: { row(item) }.disabled(loading != nil)
                    }
                    .onDelete { offsets in
                        let items = offsets.map { store.history[$0] }
                        for item in items { store.remove(item) }
                    }
                } header: { Text("최근 비교") } footer: { Text("이 폰에만 저장돼요. 밀어서 지울 수 있어요.") }

                Section("자취 도구") {
                    NavigationLink { ChecklistView() } label: { Label("입주 체크리스트", systemImage: "checklist") }
                }
                Section("월세각") {
                    Link("이용약관", destination: link("terms/"))
                    Link("개인정보처리방침", destination: link("privacy/"))
                    Link("문의하기", destination: URL(string: "mailto:support@wolsegak.com")!)
                }
            }
            .scrollContentBackground(.hidden)
            .background(Theme.bg)
            .navigationTitle("MY")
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
