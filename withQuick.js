const { withAppDelegate } = require('expo/config-plugins')

module.exports = config => withAppDelegate(config, mod => {
  const delegate = mod.modResults
  if (delegate.language !== 'swift') throw Error('SALDORA needs the Swift AppDelegate')
  if (!delegate.contents.includes('struct SaldoraQuickReminder:')) {
    delegate.contents += `
import AppIntents
import UserNotifications

@available(iOS 16.0, *)
struct SaldoraQuickReminder: AppIntent {
  static var title: LocalizedStringResource { "Напомнить о расходе" }
  static var openAppWhenRun: Bool { false }

  func perform() async throws -> some IntentResult {
    let center = UNUserNotificationCenter.current()
    let content = UNMutableNotificationContent()
    content.title = "SALDORA · Записать расход?"
    content.body = "Нажмите для быстрого ввода"
    content.sound = .default
    let request = UNNotificationRequest(
      identifier: "saldora-quick-" + UUID().uuidString,
      content: content, trigger: nil
    )
    try await center.add(request)
    return .result()
  }
}
`
  }
  return mod
})
