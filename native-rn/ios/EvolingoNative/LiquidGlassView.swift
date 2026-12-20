import UIKit

/// Native iOS Liquid Glass view.
/// Dynamically instantiates UIKit's `UIGlassEffect` at runtime on iOS 26+ and adds
/// a crisp translucent glass fallback (`UIBlurEffect(.systemUltraThinMaterialLight)` +
/// specular highlight border) so glass chrome is always visibly distinct.
@objc(LiquidGlassView)
final class LiquidGlassView: UIView {
  private let effectView = UIVisualEffectView()
  private let specularBorder = CAShapeLayer()

  @objc var cornerRadius: CGFloat = 24 {
    didSet {
      layer.cornerRadius = cornerRadius
      effectView.layer.cornerRadius = cornerRadius
      setNeedsLayout()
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

    specularBorder.fillColor = UIColor.clear.cgColor
    specularBorder.strokeColor = UIColor.white.withAlphaComponent(0.65).cgColor
    specularBorder.lineWidth = 1.0
    layer.addSublayer(specularBorder)

    updateEffect()
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    let radius = min(cornerRadius, min(bounds.width, bounds.height) / 2)
    layer.cornerRadius = radius
    effectView.layer.cornerRadius = radius
    specularBorder.frame = bounds
    specularBorder.path = UIBezierPath(
      roundedRect: bounds.insetBy(dx: 0.5, dy: 0.5),
      cornerRadius: radius
    ).cgPath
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
      effectView.backgroundColor = .clear
      specularBorder.isHidden = true
      return
    }
    specularBorder.isHidden = (cornerRadius == 0)
    effectView.effect = UIBlurEffect(style: .systemUltraThinMaterialLight)
    effectView.backgroundColor =
      (glassStyle == "clear")
        ? UIColor.white.withAlphaComponent(0.18)
        : UIColor.white.withAlphaComponent(0.32)
  }
}
