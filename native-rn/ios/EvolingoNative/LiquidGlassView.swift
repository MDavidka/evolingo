import ObjectiveC
import UIKit

/// Native iOS Liquid Glass view.
/// Dynamically instantiates UIKit's `UIGlassEffect` at runtime on iOS 26+ and adds
/// a crisp translucent glass fallback (`UIBlurEffect(.systemUltraThinMaterialLight)` +
/// specular highlight border) so glass chrome is always visibly distinct.
@objc(LiquidGlassView)
final class LiquidGlassView: UIView {
  private let effectView = UIVisualEffectView()
  private let specularBorder = CAShapeLayer()
  private let fallbackSheen = CAGradientLayer()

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

    // Diagonal highlight so the fallback material reads as glass on light surfaces.
    fallbackSheen.colors = [
      UIColor.white.withAlphaComponent(0.58).cgColor,
      UIColor.white.withAlphaComponent(0.10).cgColor,
      UIColor.white.withAlphaComponent(0.40).cgColor,
    ]
    fallbackSheen.locations = [0.0, 0.55, 1.0]
    fallbackSheen.startPoint = CGPoint(x: 0.08, y: 0.0)
    fallbackSheen.endPoint = CGPoint(x: 0.92, y: 1.0)
    layer.addSublayer(fallbackSheen)

    updateEffect()
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    let radius = min(cornerRadius, min(bounds.width, bounds.height) / 2)
    layer.cornerRadius = radius
    effectView.layer.cornerRadius = radius
    fallbackSheen.frame = bounds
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
    // +effectWithStyle: is the only initializer that resolves the glass material;
    // a bare -init leaves it unresolved. Look up the class method explicitly
    // because NSObject.Type's method(for:) only resolves instance methods.
    guard let glassClass = NSClassFromString("UIGlassEffect") else {
      return nil
    }
    let selector = NSSelectorFromString("effectWithStyle:")
    guard let method = class_getClassMethod(glassClass, selector) else {
      return nil
    }
    // UIGlassEffectStyle: regular = 0, clear = 1.
    let styleValue = (glassStyle == "clear") ? 1 : 0
    typealias EffectMethod = @convention(c) (AnyClass, Selector, Int) -> Unmanaged<UIVisualEffect>?
    let fn = unsafeBitCast(method_getImplementation(method), to: EffectMethod.self)
    return fn(glassClass, selector, styleValue)?.takeUnretainedValue()
  }

  private func updateEffect() {
    if let glass = makeRuntimeGlassEffect() {
      effectView.effect = glass
      effectView.backgroundColor = .clear
      specularBorder.isHidden = true
      fallbackSheen.isHidden = true
      return
    }
    let isFullBleed = (cornerRadius == 0)
    specularBorder.isHidden = isFullBleed
    fallbackSheen.isHidden = isFullBleed
    effectView.effect = UIBlurEffect(style: .systemUltraThinMaterialLight)
    effectView.backgroundColor =
      (glassStyle == "clear")
        ? UIColor.white.withAlphaComponent(0.18)
        : UIColor(red: 0.93, green: 0.95, blue: 1.0, alpha: 0.44)
  }
}
