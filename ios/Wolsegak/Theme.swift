import SwiftUI

enum Theme {
    static let bg = Color(hex: 0xFFF8F3)
    static let ink = Color(hex: 0x1F1A17)
    static let sub = Color(hex: 0x5A514B)   // 안내 글씨: 연한 배경에서도 읽히게 조금 진하게
    static let line = Color(hex: 0xEFE3DA)
    static let soft = Color(hex: 0xF4EBE4)
    static let brand = Color(hex: 0xFF6B3D)      // 막대·강조
    static let brandDeep = Color(hex: 0xCF440E)  // 흰 글자가 올라가는 버튼
    static let brandInk = Color(hex: 0xC2410C)   // 글자
    static let brandSoft = Color(hex: 0xFFF1E8)
}

extension Color {
    init(hex: UInt32) {
        self.init(.sRGB, red: Double((hex >> 16) & 0xFF) / 255, green: Double((hex >> 8) & 0xFF) / 255, blue: Double(hex & 0xFF) / 255)
    }
}

extension Verdict {
    var colors: (bg: Color, fg: Color) {
        switch self {
        case .good, .ok: return (Color(hex: 0xDCFCE7), Color(hex: 0x15803D))
        case .warn, .feeTrick: return (Color(hex: 0xFEF3C7), Color(hex: 0x92400E))
        case .bad, .bait: return (Color(hex: 0xFEE2E2), Color(hex: 0xB91C1C))
        case .none: return (Theme.soft, Theme.sub)
        }
    }
}

struct VerdictBadge: View {
    let verdict: Verdict
    var body: some View {
        Text(verdict.badge).font(.footnote.weight(.heavy))
            .padding(.horizontal, 10).padding(.vertical, 5)
            .foregroundStyle(verdict.colors.fg)
            .background(verdict.colors.bg, in: Capsule())
    }
}

struct Card: ViewModifier {
    var padding: CGFloat = 16
    func body(content: Content) -> some View {
        content.padding(padding)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(.white, in: RoundedRectangle(cornerRadius: 18))
            .shadow(color: Theme.ink.opacity(0.05), radius: 4, y: 1)
    }
}
extension View { func card(_ padding: CGFloat = 16) -> some View { modifier(Card(padding: padding)) } }

struct PrimaryButton: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.font(.headline).foregroundStyle(.white)
            .frame(maxWidth: .infinity, minHeight: 54)
            .background(Theme.brandDeep, in: RoundedRectangle(cornerRadius: 16))
            .opacity(configuration.isPressed ? 0.8 : 1)
    }
}

struct LoadFailed: View {
    let retry: () -> Void
    var body: some View {
        VStack(spacing: 12) {
            Text("데이터를 불러오지 못했어요").font(.headline)
            Text("인터넷 연결을 확인하고 다시 시도해 주세요.").font(.subheadline).foregroundStyle(Theme.sub)
            Button("다시 시도", action: retry).buttonStyle(.bordered)
        }
        .frame(maxWidth: .infinity).padding(.vertical, 40)
    }
}
