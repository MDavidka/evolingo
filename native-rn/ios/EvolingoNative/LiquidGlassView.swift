import ObjectiveC
import UIKit

/// Centralized native iOS Liquid Glass view.
/// - iOS 26+: uses UIKit's real `UIGlassEffect` (`.regular` / `.clear`) with zero
///   artificial tints, gradients, or stacked borders, shaped via `cornerConfiguration`.
/// - Pre-iOS 26: uses a single adaptive `UIBlurEffect(.systemUltraThinMaterial)` with
///   a delicate 0.5pt hairline edge and soft ambient depth.
@objc(LiquidGlassView)
final class LiquidGlassView: UIView {
  private let effectView = UIVisualEffectView()
  private let hairlineRim = CAShapeLayer()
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

    hairlineRim.fillColor = UIColor.clear.cgColor
    hairlineRim.lineWidth = 0.5
    layer.addSublayer(hairlineRim)

    updateEffect()
  }

  override func traitCollectionDidChange(_ previousTraitCollection: UITraitCollection?) {
    super.traitCollectionDidChange(previousTraitCollection)
    if previousTraitCollection?.userInterfaceStyle != traitCollection.userInterfaceStyle {
      updateHairlineColor()
    }
  }

  private func updateHairlineColor() {
    let isDark = traitCollection.userInterfaceStyle == .dark
    hairlineRim.strokeColor = isDark
      ? UIColor.white.withAlphaComponent(0.18).cgColor
      : UIColor.black.withAlphaComponent(0.06).cgColor
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    let radius = min(cornerRadius, min(bounds.width, bounds.height) / 2)
    layer.cornerRadius = radius
    effectView.layer.cornerRadius = radius
    layer.shadowPath = UIBezierPath(roundedRect: bounds, cornerRadius: radius).cgPath

    hairlineRim.frame = bounds
    hairlineRim.path = UIBezierPath(
      roundedRect: bounds.insetBy(dx: 0.25, dy: 0.25),
      cornerRadius: max(0, radius - 0.25)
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
    return UIGlassEffect(style: style)
  }

  private func makeRuntimeGlassEffect() -> UIVisualEffect? {
    guard let glassClass = NSClassFromString("UIGlassEffect") else {
      return nil
    }
    let selector = NSSelectorFromString("effectWithStyle:")
    guard let method = class_getClassMethod(glassClass, selector) else {
      return nil
    }
    let styleValue = (glassStyle == "clear") ? 1 : 0
    typealias EffectMethod = @convention(c) (AnyClass, Selector, Int) -> Unmanaged<UIVisualEffect>?
    let fn = unsafeBitCast(method_getImplementation(method), to: EffectMethod.self)
    return fn(glassClass, selector, styleValue)?.takeUnretainedValue()
  }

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
    let isFullBleed = (cornerRadius == 0)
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
      hairlineRim.isHidden = true
      layer.shadowColor = UIColor.black.cgColor
      layer.shadowOpacity = isFullBleed ? 0 : 0.04
      layer.shadowRadius = 8
      layer.shadowOffset = CGSize(width: 0, height: 2)
      setNeedsLayout()
      return
    }

    usesNativeGlass = false
    updateHairlineColor()
    hairlineRim.isHidden = isFullBleed
    layer.shadowColor = UIColor.black.cgColor
    layer.shadowOpacity = isFullBleed ? 0 : 0.04
    layer.shadowRadius = 8
    layer.shadowOffset = CGSize(width: 0, height: 2)
    effectView.effect = UIBlurEffect(style: .systemUltraThinMaterial)
    effectView.backgroundColor = .clear
  }
}
