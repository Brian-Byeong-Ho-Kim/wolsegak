import SwiftUI

@MainActor
final class CompareModel: ObservableObject {
    enum Step: Int { case place = 1, deposit, rent, size, fee, done }
    struct Message: Identifiable { let id = UUID(); let text: String; let mine: Bool }
    struct Choice: Identifiable { let id = UUID(); let label: String; var quiet = false; let action: () -> Void }

    @Published private(set) var messages: [Message] = []
    @Published private(set) var choices: [Choice] = []
    @Published private(set) var step = Step.place
    @Published private(set) var busy = false
    @Published var result: JudgeResult?
    private var input = JudgeInput(place: "", sgg: "")
    private var run = 0      // 새로 시작하면 이전 응답을 버린다

    var stepCount: Int { input.jeonse ? 3 : 5 }
    var stepNumber: Int { input.jeonse ? [1: 1, 2: 2, 4: 3][step.rawValue] ?? 3 : min(step.rawValue, 5) }
    var placeholder: String {
        switch step {
        case .place: return "학교, 동네 또는 역 (예: 신림동)"
        case .deposit: return input.jeonse ? "예: 1억5천" : "예: 500, 1천"
        case .rent: return "예: 50"
        case .size: return "평이나 ㎡ (예: 6평)"
        case .fee: return "예: 7"
        case .done: return ""
        }
    }

    init() { restart() }

    func restart() {
        run += 1
        busy = false
        result = nil
        input = JudgeInput(place: "", sgg: "")
        step = .place
        messages = []
        choices = []
        bot("어느 학교나 동네, 역 근처예요?")
    }

    func start(at place: Place) {
        restart()
        pick(place)
    }

    func send(_ raw: String) {
        let text = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty, !busy, step != .done else { return }
        me(text)
        switch step {
        case .place: search(text)
        case .deposit:
            guard let v = Fmt.parseMoney(text) else { return bot("숫자로 적어 주세요. 예: 500 또는 1천") }
            setDeposit(v)
        case .rent:
            guard let v = Fmt.parseMoney(text), v > 0 else { return bot("월세를 숫자로 적어 주세요. 예: 50") }
            setRent(v)
        case .size: setSize(Fmt.parseArea(text))
        case .fee:
            guard let v = Fmt.parseMoney(text) else { return bot("관리비를 숫자로 적어 주세요. 예: 7") }
            setFee(v)
        case .done: break
        }
    }

    private func bot(_ t: String) { messages.append(Message(text: t, mine: false)) }
    private func me(_ t: String) { messages.append(Message(text: t, mine: true)) }
    private func choice(_ label: String, quiet: Bool = false, _ action: @escaping () -> Void) -> Choice {
        Choice(label: label, quiet: quiet) { [weak self] in self?.me(label); action() }
    }

    private func search(_ text: String) {
        busy = true
        let id = run
        Task {
            do {
                let index = try await SiteData.shared.loadIndex()
                let stations = try await SiteData.shared.stations()
                guard id == run else { return }
                busy = false
                let hits = PlaceSearch.find(text, index: index, stations: stations)
                if hits.count == 1 { return pick(hits[0]) }
                if hits.isEmpty {
                    choices = []
                    return bot("그곳을 찾지 못했어요. 「성균관대」, 「관악구 신림동」, 「신림역」처럼 적어 주세요.")
                }
                bot("어디를 말하는 건가요?")
                choices = hits.map { p in
                    choice(p.detail.isEmpty ? p.label : "\(p.label) · \(p.detail)") { [weak self] in self?.pick(p) }
                }
            } catch {
                guard id == run else { return }
                busy = false
                bot("데이터를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 적어 주세요.")
            }
        }
    }

    private func pick(_ p: Place) {
        input.place = p.label
        input.sgg = p.sgg
        input.dong = p.dong
        bot(p.label.hasSuffix("역") ? "\(p.label)이 있는 \(p.detail) 기준으로 볼게요." : "\(p.label) 근처로 볼게요.")
        askDeposit()
    }

    private func askDeposit() {
        step = .deposit
        bot(input.jeonse ? "전세 보증금은 얼마예요? (만원)" : "보증금은 얼마예요? (만원)")
        let options = input.jeonse ? ["5천", "1억", "1억5천", "2억"] : ["300", "500", "1천", "2천", "5천"]
        choices = options.map { t in choice(t) { [weak self] in self?.setDeposit(Fmt.parseMoney(t) ?? 0) } }
        if !input.jeonse {
            choices.append(choice("전세예요", quiet: true) { [weak self] in self?.input.jeonse = true; self?.askDeposit() })
        }
    }

    private func setDeposit(_ v: Double) {
        guard !input.jeonse || v > 0 else { return bot("전세 보증금을 숫자로 적어 주세요. 예: 1억5천") }
        input.deposit = v
        if input.jeonse { return askSize() }
        step = .rent
        bot("월세는 얼마예요? (만원, 관리비 빼고)")
        choices = ["30", "40", "45", "50", "60", "70"].map { t in choice(t) { [weak self] in self?.setRent(Double(t)!) } }
    }

    private func setRent(_ v: Double) { input.rent = v; askSize() }

    private func askSize() {
        step = .size
        bot("방 크기를 알아요? 모르면 원룸 기준으로 비교해요.")
        choices = [
            choice("원룸 (7평 이하)") { [weak self] in self?.setSize(nil) },
            choice("투룸 (8~12평)") { [weak self] in self?.setSize(33) },
            choice("몰라요", quiet: true) { [weak self] in self?.setSize(nil) },
        ]
    }

    private func setSize(_ v: Double?) {
        input.area = v
        if input.jeonse { return judge() }
        step = .fee
        bot("관리비는 얼마예요? (만원)\n실거래에는 관리비가 없어서 판정은 월세로 하고, 실제 부담을 따로 알려 드려요.")
        choices = ["5", "7", "10", "15"].map { t in choice(t) { [weak self] in self?.setFee(Double(t)!) } }
        choices.insert(choice("없음") { [weak self] in self?.setFee(0) }, at: 0)
        choices.append(choice("몰라요", quiet: true) { [weak self] in self?.setFee(nil) })
    }

    private func setFee(_ v: Double?) { input.fee = v; judge() }

    private func judge() {
        step = .done
        choices = []
        busy = true
        bot("실거래와 비교하고 있어요…")
        let request = input, id = run
        Task {
            do {
                let deals = try await SiteData.shared.deals(request.sgg)
                let r = await Task.detached { Judge.run(request, deals: deals) }.value
                guard id == run else { return }
                busy = false
                bot(r.verdict.title + ".")
                choices = [
                    Choice(label: "결과 다시 보기") { [weak self] in self?.result = r },
                    Choice(label: "다른 방 비교", quiet: true) { [weak self] in self?.restart() },
                ]
                result = r
            } catch {
                guard id == run else { return }
                busy = false
                bot("데이터를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.")
                choices = [Choice(label: "다시 시도") { [weak self] in self?.judge() }]
            }
        }
    }
}

struct CompareView: View {
    @StateObject private var model = CompareModel()
    @EnvironmentObject private var store: LocalStore
    @EnvironmentObject private var router: Router
    @State private var text = ""
    @FocusState private var focused: Bool

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                progress
                ScrollViewReader { proxy in
                    ScrollView {
                        VStack(alignment: .leading, spacing: 12) {
                            if model.step == .place { intro }
                            ForEach(model.messages) { bubble($0) }
                            choiceGrid
                            Color.clear.frame(height: 1).id("end")
                        }
                        .padding(.horizontal, 20).padding(.vertical, 14)
                    }
                    .scrollDismissesKeyboard(.interactively)
                    .onChange(of: model.messages.count) { withAnimation { proxy.scrollTo("end", anchor: .bottom) } }
                }
                if model.step != .done { inputBar }
            }
            .background(Theme.bg)
            .navigationTitle("월세각")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                Button { model.restart(); text = "" } label: { Image(systemName: "arrow.counterclockwise") }
                    .accessibilityLabel("새로 시작")
            }
            .navigationDestination(item: $model.result) { r in
                ResultView(result: r) { model.restart() }
            }
        }
        .onChange(of: model.result) { _, r in if let r { store.add(r) } }
        .onChange(of: router.startPlace, initial: true) { _, p in
            guard let p else { return }
            router.startPlace = nil
            model.start(at: p)
        }
    }

    private var intro: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("이 방, 비싼 걸까?\n30초면 알려 드려요").font(.title.weight(.black))
            Text("국토부 실거래가와 비교해 적정 월세를 판정해요").font(.subheadline).foregroundStyle(Theme.sub)
        }
        .padding(.bottom, 6)
    }

    private var progress: some View {
        VStack(spacing: 6) {
            ProgressView(value: Double(model.stepNumber), total: Double(model.stepCount)).tint(Theme.brand)
            Text("\(model.stepNumber) / \(model.stepCount) 단계").font(.caption).foregroundStyle(Theme.sub)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.horizontal, 20).padding(.top, 8)
    }

    private func bubble(_ m: CompareModel.Message) -> some View {
        HStack {
            if m.mine { Spacer(minLength: 48) }
            Text(m.text).font(.body)
                .foregroundStyle(m.mine ? .white : Theme.ink)
                .padding(.horizontal, 14).padding(.vertical, 11)
                .background(m.mine ? Theme.brandDeep : .white, in: RoundedRectangle(cornerRadius: 18))
            if !m.mine { Spacer(minLength: 48) }
        }
    }

    private var choiceGrid: some View {
        let wide = model.choices.contains { $0.label.count > 6 }
        return LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: wide ? 1 : 3), spacing: 8) {
            ForEach(model.choices) { c in
                Button { focused = false; c.action() } label: {
                    Text(c.label).font(.body.weight(c.quiet ? .medium : .bold))
                        .foregroundStyle(c.quiet ? Theme.sub : Theme.ink)
                        .frame(maxWidth: .infinity, minHeight: 48)
                        .background(c.quiet ? .clear : .white, in: RoundedRectangle(cornerRadius: 14))
                        .overlay(RoundedRectangle(cornerRadius: 14)
                            .strokeBorder(Theme.line, style: StrokeStyle(lineWidth: 1.5, dash: c.quiet ? [5, 4] : [])))
                }
            }
        }
    }

    private var inputBar: some View {
        HStack(spacing: 8) {
            TextField(model.placeholder, text: $text).focused($focused).submitLabel(.send).onSubmit(send)
                .autocorrectionDisabled()
            Button(action: send) {
                Image(systemName: "arrow.up").font(.headline).foregroundStyle(.white)
                    .frame(width: 44, height: 44).background(Theme.brandDeep, in: Circle())
            }
            .accessibilityLabel("보내기")
            .disabled(model.busy || text.trimmingCharacters(in: .whitespaces).isEmpty)
        }
        .padding(.leading, 18).padding(6)
        .background(.white, in: Capsule())
        .shadow(color: Theme.ink.opacity(0.08), radius: 8, y: 2)
        .padding(.horizontal, 16).padding(.vertical, 10)
    }

    private func send() { let t = text; text = ""; model.send(t) }
}
