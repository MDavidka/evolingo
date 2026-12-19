import Foundation
import React

@objc(LiquidGlassViewManager)
final class LiquidGlassViewManager: RCTViewManager {
  override static func requiresMainQueueSetup() -> Bool {
    return true
  }

  override func view() -> UIView! {
    return LiquidGlassView()
  }
}
