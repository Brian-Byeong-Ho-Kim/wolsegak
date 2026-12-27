import SwiftUI

struct ResultView: View {
    let result: JudgeResult
    var onAnother: (() -> Void)?
    @Environment(\.dismiss) private var dismiss
    @EnvironmentObject private var router: Router
    @State private var allDeals = false
    @State private var showDeals = false
    @State private var showFee = false
    @State private var copied = false

    private var input: JudgeInput { result.input }
    private var enough: Bool { result.count >= 8 }

    var body: some View {
        ScrollView {
            VStack(spacing: 14) {
                verdictCard
                Button { openMap() } label: {
                    Label("\(input.place) 지도에서 보기", systemImage: "map").font(.subheadline.bold()).frame(maxWidth: .infinity).padding(.vertical, 12)
                }
                .foregroundStyle(Theme.brandInk).background(.white, in: RoundedRectangle(cornerRadius: 14))
                if result.verdict == .bait { baitCard }
                if enough { numbers }
                if enough && !input.jeonse && input.rent > result.mid + 1 { negotiate }
                if !result.recent.isEmpty { fold("🧾 최근 비슷한 실거래 \(result.recent.count)건", $showDeals) { deals } }
                fold("🧮 중개보수(복비) 상한", $showFee) { brokerage }
                basis
            }
            .padding(20)
        }
        .background(Theme.bg)
        .navigationTitle("판정 결과").homeButton()
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                if enough { ShareLink(item: shareText) { Label("공유", systemImage: "square.and.arrow.up") } }
            }
        }
        .safeAreaInset(edge: .bottom) {
            Button("다른 방 비교") { onAnother?(); dismiss() }
                .buttonStyle(PrimaryButton())
                .padding(.horizontal, 20).padding(.vertical, 10)
                .background(Theme.bg)
        }
    }

    private var price: String { input.jeonse ? "전세 \(Fmt.won(input.deposit))" : "보증금 \(Fmt.won(input.deposit)) · 월세 \(Fmt.n(input.rent))만원" }
    private var percentText: String {
        let p = Int((result.percentile * 100).rounded())
        return p <= 50 ? "싼 쪽 \(max(1, p))%" : "비싼 쪽 \(max(1, 100 - p))%"
    }

    private var verdictCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("\(input.place) · \(price)").font(.footnote).foregroundStyle(Theme.sub)
            VerdictBadge(verdict: result.verdict)
            Text(result.verdict.title).font(.title.weight(.black))
            if enough {
                Text("비슷한 집 \(Fmt.n(result.count))건 중 \(percentText) 위치예요." + (result.count < 30 ? " 거래가 적어서 참고만 하세요." : ""))
                    .font(.subheadline).foregroundStyle(Theme.sub)
                meter
            } else {
                Text("방 크기를 「몰라요」로 하거나 동 대신 구 이름으로 다시 비교해 보세요.").font(.subheadline).foregroundStyle(Theme.sub)
            }
            if result.verdict == .feeTrick, let fee = input.fee {
                Text("월세만 보면 아주 싸지만 관리비 \(Fmt.n(fee))만원을 합치면 평범한 가격이에요. 관리비에 무엇이 포함됐는지 확인하세요.").font(.subheadline)
            }
        }
        .card(20)
    }

    private var meter: some View {
        VStack(spacing: 8) {
            GeometryReader { g in
                HStack(spacing: 0) {
                    Color(hex: 0xBBF7D0).frame(width: g.size.width * 0.6)
                    Color(hex: 0xFDE68A).frame(width: g.size.width * 0.2)
                    Color(hex: 0xFECACA)
                }
                .clipShape(Capsule())
                .overlay(alignment: .leading) {
                    Capsule().fill(Theme.ink).frame(width: 6, height: 24)
                        .overlay(Capsule().stroke(.white, lineWidth: 2))
                        .offset(x: g.size.width * min(0.97, max(0.01, result.percentile)) - 3)
                }
            }
            .frame(height: 12)
            HStack { Text("싼 편"); Spacer(); Text("비싼 편") }.font(.caption).foregroundStyle(Theme.sub)
        }
        .padding(.top, 6)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("비슷한 집 중 \(percentText)")
    }

    private var baitCard: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("미끼매물일 수 있어요").font(.headline)
            Text("이보다 싸게 계약된 집이 드물어요. 방문 전에 실제로 있는 방인지 묻고, 집을 보기 전에는 돈을 보내지 마세요.").font(.subheadline)
        }
        .card()
    }

    private var numbers: some View {
        LazyVGrid(columns: [GridItem(.flexible(), spacing: 10), GridItem(.flexible())], spacing: 10) {
            if input.jeonse {
                tile("적정 전세", "\(Fmt.won(result.low))~", "\(Fmt.won(result.high))까지")
                tile("중간값", Fmt.won(result.mid), "면적을 맞춰 계산")
            } else {
                tile("내 보증금이면", "\(Fmt.n(result.low))~\(Fmt.n(result.high))만원", "중간 \(Fmt.n(result.mid))만원")
                tile("협상 목표", input.rent > result.mid + 1 ? "\(Fmt.n(result.mid))만원" : "이대로 괜찮아요",
                     input.rent > result.mid + 1 ? "\(Fmt.n(input.rent - result.mid))만원 낮춰 보세요" : "중간값 수준이거나 그보다 낮아요")
                if let fee = input.fee {
                    tile("월 실제 부담", "\(Fmt.n(result.monthlyTotal))만원", "월세 \(Fmt.n(input.rent)) + 관리비 \(Fmt.n(fee))")
                }
                tile("전세로 환산하면", Fmt.won(result.asJeonse), "전환율 연 6% 기준")
            }
        }
    }

    private func tile(_ title: String, _ value: String, _ note: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title).font(.caption).foregroundStyle(Theme.sub)
            Text(value).font(.title3.weight(.black)).minimumScaleFactor(0.7).lineLimit(1)
            Text(note).font(.caption).foregroundStyle(Theme.sub)
            Spacer(minLength: 0)
        }
        .frame(maxHeight: .infinity, alignment: .top)
        .card(14)
    }

    /// 처음엔 제목만, 누르면 펼쳐진다
    private func fold<C: View>(_ title: String, _ open: Binding<Bool>, @ViewBuilder _ content: () -> C) -> some View {
        VStack(spacing: 0) {
            Button { withAnimation { open.wrappedValue.toggle() } } label: {
                HStack {
                    Text(title).font(.headline).foregroundStyle(Theme.ink)
                    Spacer()
                    Text(open.wrappedValue ? "접기 ▲" : "보기 ▼").font(.subheadline).foregroundStyle(Theme.sub)
                }
                .padding(16).contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .background(.white, in: RoundedRectangle(cornerRadius: 18))
            if open.wrappedValue { content().padding(.top, 8) }
        }
    }

    /// 중간보다 비싸면, 집주인·중개사에게 보낼 협상 문자를 바로 복사
    private var negotiate: some View {
        let msg = "안녕하세요, \(input.place) 방 문의드린 사람입니다. 국토부 실거래가를 보니 비슷한 방이 보증금 \(Fmt.won(input.deposit))에 월세 \(Fmt.n(result.mid))만원 정도에 계약되던데, 월세를 \(Fmt.n(result.mid))만원으로 조정 가능할까요?"
        return Button {
            UIPasteboard.general.string = msg
            copied = true
        } label: {
            Text(copied ? "✓ 복사했어요. 문자나 카톡에 붙여 넣으세요" : "💬 협상 문자 복사 (월세 \(Fmt.n(result.mid))만원 제안)")
                .font(.subheadline.bold()).frame(maxWidth: .infinity, minHeight: 48)
                .foregroundStyle(Theme.ink)
                .background(.white, in: RoundedRectangle(cornerRadius: 14))
                .overlay(RoundedRectangle(cornerRadius: 14).strokeBorder(Theme.line, lineWidth: 1.5))
        }
        .buttonStyle(.plain)
    }

    private func openMap() {
        Task {
            let idx = try? await SiteData.shared.loadIndex()
            let g = idx?.sgg.first { $0.code == input.sgg }?.name ?? ""
            router.showOnMap(addr: input.dong.map { "\(g) \($0)" }, kw: "\(Fmt.shortSgg(g)) \(input.place)".trimmingCharacters(in: .whitespaces))
        }
    }

    private var deals: some View {
        let list = allDeals ? result.recent : Array(result.recent.prefix(8))
        return VStack(alignment: .leading, spacing: 0) {
            Text("🧾 최근 비슷한 실거래").font(.headline)
            Text("한 줄을 누르면 지도에서 그 건물 위치를 보여 줘요. 신고된 계약만 있어요.").font(.caption).foregroundStyle(Theme.sub).padding(.bottom, 8)
            ForEach(Array(list.enumerated()), id: \.offset) { _, d in
                Divider()
                HStack(alignment: .firstTextBaseline) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("\(d.dong) · \(d.typeName)").font(.subheadline.bold())
                        Text("\(Self.date(d.date)) · \(Fmt.n(d.area))㎡(\(d.pyeong)평)" + (d.floor.map { " · \($0 < 0 ? "지하" : "\($0)층")" } ?? ""))
                            .font(.caption).foregroundStyle(Theme.sub)
                    }
                    Spacer()
                    Text(input.jeonse ? Fmt.won(d.deposit) : "\(Fmt.n(d.deposit)) / \(Fmt.n(d.rent))").font(.subheadline.bold())
                    Image(systemName: "mappin.and.ellipse").foregroundStyle(Theme.brandInk)
                }
                .padding(.vertical, 9)
                .contentShape(Rectangle())
                .onTapGesture { router.showDeal(sgg: input.sgg, d) }
            }
            if result.recent.count > 8 {
                Button(allDeals ? "접기" : "\(result.recent.count)건 모두 보기") { withAnimation { allDeals.toggle() } }
                    .font(.subheadline.bold()).padding(.top, 8)
            }
        }
        .card()
    }

    private static func date(_ n: Int) -> String {
        let s = String(format: "%06d", n)
        return "\(s.prefix(2)).\(s.dropFirst(2).prefix(2)).\(s.suffix(2))"
    }

    /// 주택 임대차 중개보수 상한 (공인중개사법 시행규칙 제20조, 2021.10 개정 요율)
    private var fee: (base: Double, rate: Double, cap: Double?, max: Double) {
        var base = input.deposit + input.rent * 100
        if base < 5000 { base = input.deposit + input.rent * 70 }
        let (rate, cap): (Double, Double?) =
            base < 5000 ? (0.005, 20) : base < 10000 ? (0.004, 30) : base < 60000 ? (0.003, nil)
            : base < 120000 ? (0.004, nil) : base < 150000 ? (0.005, nil) : (0.006, nil)
        let v = base * rate
        return (base, rate, cap, cap.map { min(v, $0) } ?? v)
    }

    private var brokerage: some View {
        let f = fee
        return VStack(alignment: .leading, spacing: 8) {
            Text("🧮 중개보수(복비) 상한").font(.headline)
            HStack(alignment: .firstTextBaseline, spacing: 4) {
                Text(Fmt.n((f.max * 10000).rounded())).font(.title2.weight(.black))
                Text("원까지").font(.subheadline)
                Spacer()
                Text("부가세 별도일 수 있어요").font(.caption).foregroundStyle(Theme.sub)
            }
            Text(input.jeonse
                 ? "거래금액 \(Fmt.won(f.base)) × 상한요율 \(String(format: "%.1f", f.rate * 100))%" + (f.cap.map { " (한도 \(Fmt.n($0))만원)" } ?? "")
                 : "거래금액 = 보증금 + 월세 × \(input.deposit + input.rent * 100 < 5000 ? "70" : "100")개월 = \(Fmt.won(f.base))\n× 상한요율 \(String(format: "%.1f", f.rate * 100))%" + (f.cap.map { ", 한도 \(Fmt.n($0))만원 중 작은 금액" } ?? ""))
                .font(.footnote).foregroundStyle(Theme.sub)
            VStack(alignment: .leading, spacing: 4) {
                Text("· 상한 안에서 중개사와 금액을 협의할 수 있어요. 계약 전에 부가세 포함 최종 금액을 확인하세요.")
                Text("· 오피스텔은 기준이 달라요(전용 85㎡ 이하 등 요건을 갖추면 0.4%).")
                Text("· 현금·계좌이체로 10만원 이상 냈다면 현금영수증을 받으세요.")
            }
            .font(.caption).foregroundStyle(Theme.sub)
        }
        .card()
    }

    private var basis: some View {
        var parts = ["국토교통부 전월세 실거래 신고 자료", "신규 계약", "아파트 제외"]
        if let a = input.area { parts.append("전용 \(Fmt.n(a * 0.75))~\(Fmt.n(a * 1.25))㎡") } else { parts.append("전용 23㎡(7평) 이하") }
        if let b = result.band { parts.append("보증금 \(Fmt.won(b.lowerBound))~\(Fmt.won(b.upperBound))") }
        if result.dongFallback { parts.append("동 거래가 적어 구 전체와 비교") }
        return Text("비교 기준 · " + parts.joined(separator: " · ") + "\n참고용 정보이며 관리비·층·방향·옵션은 반영되지 않아요.")
            .font(.caption).foregroundStyle(Theme.sub).frame(maxWidth: .infinity, alignment: .leading)
    }

    private var shareText: String {
        "\(input.place) \(price)\n→ \(result.verdict.title) (비슷한 집 \(Fmt.n(result.count))건 중 \(percentText))\n월세각에서 확인: \(SiteData.site.absoluteString)/?from=ios"
    }
}
