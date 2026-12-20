import ObjectiveC
import UIKit

/// Native iOS Liquid Glass view.
/// On iOS 26+ instantiates UIKit's `UIGlassEffect` at runtime and shapes it with
/// `UIGlassEffect`'s real API surface: `+effectWithStyle:`, `tintColor`, and
/// `UIView.cornerConfiguration` (glass ignores `layer.cornerRadius`). Earlier
/// iOS gets a visibly frosted fallback material.
@objc(LiquidGlassView)
final class LiquidGlassView: UIView {
  private let effectView = UIVisualEffectView()
  private let specularBorder = CAShapeLayer()
  private let fallbackSheen = CAGradientLayer()
  private let topEdgeGlow = CAGradientLayer()
  private let rimMask = CAShapeLayer()
  private var usesNativeGlass = false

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
    clipsToBounds = false
    layer.cornerCurve = .continuous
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
    rimMask.frame = bounds
    rimMask.path = UIBezierPath(
      roundedRect: bounds,
      cornerRadius: radius
    ).cgPath

    if usesNativeGlass {
      applyGlassCornerConfiguration(radius: radius)
    }
  }

  override func didAddSubview(_ subview: UIView) {
    super.didAddSubview(subview)
    if subview !== effectView {
      sendSubviewToBack(effectView)
    }
  }

  // MARK: - Liquid Glass (iOS 26+)

  @available(iOS 26.0, *)
  private func makeDirectGlassEffect() -> UIVisualEffect {
    let style: UIGlassEffect.Style = (glassStyle == "clear") ? .clear : .regular
    let glass = UIGlassEffect(style: style)
    // Subtle cool tint keeps the material visible over a white canvas.
    glass.tintColor = UIColor(red: 0.82, green: 0.86, blue: 0.95, alpha: 0.30)
    return glass
  }

  private func makeRuntimeGlassEffect() -> UIVisualEffect? {
    // Compiled against a pre-iOS 26 SDK: resolve +effectWithStyle: at runtime.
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
    guard let effect = fn(glassClass, selector, styleValue)?.takeUnretainedValue() else {
      return nil
    }
    if effect.responds(to: NSSelectorFromString("setTintColor:")) {
      effect.setValue(
        UIColor(red: 0.82, green: 0.86, blue: 0.95, alpha: 0.30),
        forKey: "tintColor"
      )
    }
    return effect
  }

  /// On iOS 26+ the glass material is shaped by `UIView.cornerConfiguration`,
  /// not `layer.cornerRadius`; without this the glass draws as a full-bleed slab.
  private func applyGlassCornerConfiguration(radius: CGFloat) {
    guard
      let radiusClass = NSClassFromString("UICornerRadius"),
      let configClass = NSClassFromString("UICornerConfiguration")
    else {
      return
    }
    let fixedSel = NSSelectorFromString("fixedRadius:")
    guard let fixedMethod = class_getClassMethod(radiusClass, fixedSel) else {
      return
    }
    typealias RadiusMethod = @convention(c) (AnyClass, Selector, CGFloat) -> Unmanaged<AnyObject>
    let fixedFn = unsafeBitCast(method_getImplementation(fixedMethod), to: RadiusMethod.self)
    let cornerRadiusObj = fixedFn(radiusClass, fixedSel, radius).takeUnretainedValue()

    let configSel = NSSelectorFromString("configurationWithUniformRadius:")
    guard let configMethod = class_getClassMethod(configClass, configSel) else {
      return
    }
    typealias ConfigMethod = @convention(c) (AnyClass, Selector, AnyObject) -> Unmanaged<AnyObject>
    let configFn = unsafeBitCast(method_getImplementation(configMethod), to: ConfigMethod.self)
    let config = configFn(configClass, configSel, cornerRadiusObj).takeUnretainedValue()

    if effectView.responds(to: NSSelectorFromString("setCornerConfiguration:")) {
      effectView.setValue(config, forKey: "cornerConfiguration")
    }
  }

  private func updateEffect() {
    let nativeGlass: UIVisualEffect?
    if #available(iOS 26.0, *) {
      nativeGlass = makeDirectGlassEffect()
    } else {
      nativeGlass = makeRuntimeGlassEffect()
    }
    if let glass = nativeGlass {
      usesNativeGlass = true
      effectView.effect = glass
      effectView.backgroundColor = .clear
      specularBorder.isHidden = true
      fallbackSheen.isHidden = true
      topEdgeGlow.isHidden = true
      // Soft ambient shadow separates the glass capsule from the content.
      layer.shadowColor = UIColor.black.cgColor
      layer.shadowOpacity = (cornerRadius == 0) ? 0 : 0.10
      layer.shadowRadius = 14
      layer.shadowOffset = CGSize(width: 0, height: 6)
      setNeedsLayout()
      return
    }
    usesNativeGlass = false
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
