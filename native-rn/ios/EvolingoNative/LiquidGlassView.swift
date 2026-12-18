import UIKit

/// Native iOS Liquid Glass view.
/// Uses UIKit's `UIGlassEffect` on iOS 26+ and falls back to `UIBlurEffect` on earlier iOS versions.
@objc(LiquidGlassView)
final class LiquidGlassView: UIView {
  private let effectView = UIVisualEffectView()

  @objc var cornerRadius: CGFloat = 24 {
    didSet {
      layer.cornerRadius = cornerRadius
      effectView.layer.cornerRadius = cornerRadius
    }
  }

  @objc var glassStyle: NSString = "regular" {
    didSet {
      updateEffect()
    }
  }

  override init(frame: CGRect) {
    super.init(frame: frame)
    commonInit()
  }

  required init?(coder: NSCoder) {
    super.init(coder: coder)
    commonInit()
  }

  private func commonInit() {
    clipsToBounds = true
    effectView.clipsToBounds = true
    effectView.translatesAutoresizingMaskIntoConstraints = false
    insertSubview(effectView, at: 0)
    NSLayoutConstraint.activate([
      effectView.topAnchor.constraint(equalTo: topAnchor),
      effectView.bottomAnchor.constraint(equalTo: bottomAnchor),
      effectView.leadingAnchor.constraint(equalTo: leadingAnchor),
      effectView.trailingAnchor.constraint(equalTo: trailingAnchor),
    ])
    updateEffect()
  }

  private func updateEffect() {
    #if compiler(>=6.2)
    if #available(iOS 26.0, *) {
      let style: UIGlassEffect.Style = (glassStyle == "clear") ? .clear : .regular
      effectView.effect = UIGlassEffect(style: style)
      return
    }
    #endif
    effectView.effect = UIBlurEffect(style: .systemMaterial)
  }
}
