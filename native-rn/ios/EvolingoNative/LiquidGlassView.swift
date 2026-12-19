import UIKit

/// Native iOS Liquid Glass view.
/// Dynamically instantiates UIKit's `UIGlassEffect` at runtime on iOS 26+ (even when
/// compiled with Xcode 16), and falls back to `UIBlurEffect(.systemUltraThinMaterialLight)`
/// on earlier iOS versions.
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
    backgroundColor = .clear
    clipsToBounds = true
    layer.cornerCurve = .continuous
    effectView.clipsToBounds = true
    effectView.layer.cornerCurve = .continuous
    effectView.isUserInteractionEnabled = false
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

  override func didAddSubview(_ subview: UIView) {
    super.didAddSubview(subview)
    if subview !== effectView {
      sendSubviewToBack(effectView)
    }
  }

  private func makeRuntimeGlassEffect() -> UIVisualEffect? {
    guard let glassClass = NSClassFromString("UIGlassEffect") as? NSObject.Type else {
      return nil
    }
    let selector = NSSelectorFromString("effectWithStyle:")
    if glassClass.responds(to: selector) {
      let styleValue: Int = (glassStyle == "clear") ? 1 : 0
      typealias EffectMethod = @convention(c) (AnyClass, Selector, Int) -> Unmanaged<UIVisualEffect>?
      let imp = glassClass.method(for: selector)
      let fn = unsafeBitCast(imp, to: EffectMethod.self)
      if let effect = fn(glassClass, selector, styleValue)?.takeUnretainedValue() {
        return effect
      }
    }
    return glassClass.init() as? UIVisualEffect
  }

  private func updateEffect() {
    if let glass = makeRuntimeGlassEffect() {
      effectView.effect = glass
      return
    }
    effectView.effect = UIBlurEffect(style: .systemUltraThinMaterialLight)
  }
}
