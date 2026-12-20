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
  private let topEdgeGlow = CAGradientLayer()
  private let rimMask = CAShapeLayer()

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
    specularBorder.strokeColor = UIColor.white.withAlphaComponent(0.85).cgColor
    specularBorder.lineWidth = 1.5
    layer.addSublayer(specularBorder)

    // Top-edge specular line: the bright bevel that makes frosted glass read as glass.
    topEdgeGlow.frame = CGRect(x: 0, y: 0, width: 1, height: 1)
    topEdgeGlow.startPoint = CGPoint(x: 0, y: 0)
    topEdgeGlow.endPoint = CGPoint(x: 0, y: 1)
    topEdgeGlow.colors = [
      UIColor.white.withAlphaComponent(0.9).cgColor,
      UIColor.white.withAlphaComponent(0.0).cgColor,
    ]
    topEdgeGlow.mask = rimMask
    layer.addSublayer(topEdgeGlow)

    // Diagonal highlight so the fallback material reads as glass on light surfaces.
    fallbackSheen.colors = [
      UIColor.white.withAlphaComponent(0.62).cgColor,
      UIColor.white.withAlphaComponent(0.08).cgColor,
      UIColor.white.withAlphaComponent(0.42).cgColor,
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
    layer.shadowPath = UIBezierPath(
      roundedRect: bounds,
      cornerRadius: radius
    ).cgPath
    effectView.layer.cornerRadius = radius
    fallbackSheen.frame = bounds
    specularBorder.frame = bounds
    specularBorder.path = UIBezierPath(
      roundedRect: bounds.insetBy(dx: 0.75, dy: 0.75),
      cornerRadius: max(0, radius - 0.75)
    ).cgPath
    topEdgeGlow.frame = bounds
    // The glow band covers the top 22% of the pill, masked to the rounded shape.
    rimMask.frame = bounds
    rimMask.path = UIBezierPath(
      roundedRect: bounds,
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
      topEdgeGlow.isHidden = true
      layer.shadowOpacity = 0
      return
    }
    // Pre-iOS 26 fallback: frosted material with a lit rim and soft shadow so it
    // is clearly visible even over a white background.
    let isFullBleed = (cornerRadius == 0)
    specularBorder.isHidden = isFullBleed
    fallbackSheen.isHidden = isFullBleed
    topEdgeGlow.isHidden = isFullBleed
    layer.shadowColor = UIColor.black.cgColor
    layer.shadowOpacity = isFullBleed ? 0 : 0.12
    layer.shadowRadius = 12
    layer.shadowOffset = CGSize(width: 0, height: 5)
    effectView.effect = UIBlurEffect(style: .systemThinMaterialLight)
    effectView.backgroundColor =
      (glassStyle == "clear")
        ? UIColor.white.withAlphaComponent(0.20)
        : UIColor(red: 0.94, green: 0.96, blue: 1.0, alpha: 0.50)
  }
}
