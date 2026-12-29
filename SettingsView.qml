import QtQuick
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "Model.js" as Model

// Everything that can be set, in one place: you, your phone, the AI, senses, the
// desktop pet, alerts and backups.
Column {
  id: root

  property var service: null
  property var strings: null
  property color foreground: Commons.Color.popups.text
  property color accent: Commons.Color.accent
  property color warning: Commons.Color.warning
  property color urgent: Commons.Color.urgent
  property color dim: Commons.Color.muted
  property color goodGreen: "green"

  readonly property bool textInputActive: nameInput.activeFocus || modelInput.activeFocus
  readonly property var info: service ? service.settingsInfo : null
  readonly property var models: info && info.models ? info.models : []
  readonly property var backups: info && info.backups ? info.backups.slice(0, 5) : []
  readonly property var senses: info && info.senses ? info.senses : ({})
  readonly property string model: service ? service.ollamaModel : ""
  readonly property string aiProblem: service && !service.ollamaWarm ? service.ollamaProblem : ""
  readonly property string aiCommand: Model.chatFixCommand(aiProblem, model)
  property string confirmBackup: ""

  signal closeRequested()
  signal thanksRequested()
  signal phoneRequested()
  signal releaseInputFocus()

  spacing: Style.space(8)

  onVisibleChanged: {
    confirmBackup = ""
    if (visible && service) service.loadSettings()
  }

  function tr(key) { return strings ? strings.t(key) : key }
  function pref(key, fallback) { return service && service.prefs && service.prefs[key] !== undefined ? service.prefs[key] : fallback }
  function flip(key) { if (service) service.setPref(key, !pref(key, true)) }

  // "What it senses now", or why there is nothing
  function sensed(key, emptyKey) {
    var now = Model.plainText(senses[key] || "", 80)
    return now !== "" ? tr("settings.sensesNow").arg(now) : tr(emptyKey)
  }

  function saveName() {
    var name = nameInput.text.trim()
    if (name !== "" && service) service.setPref("playerName", name)
    nameInput.text = ""
    nameInput.focus = false
    root.releaseInputFocus()
  }

  function saveModel() {
    var name = modelInput.text.trim()
    if (name !== "" && service) service.setOllamaModel(name)
    modelInput.text = ""
    modelInput.focus = false
    root.releaseInputFocus()
  }

  component Section: SectionHeader {
    tone: root.accent
    dim: root.dim
  }

  component Toggle: SettingToggle {
    onText: root.tr("settings.on")
    offText: root.tr("settings.off")
    foreground: root.foreground
    accent: root.accent
    onColor: root.goodGreen
    dim: root.dim
  }

  component Small: Button {
    foreground: root.foreground
    accent: root.accent
    bordered: true
    fontSize: Style.font.caption
    horizontalPadding: Style.space(8)
    verticalPadding: Style.space(2)
  }

  component Note: PlainText {
    width: parent ? parent.width : 0
    color: root.dim
    font.pixelSize: Style.font.caption
    wrapMode: Text.WordWrap
  }

  component Entry: TextField {
    foreground: root.foreground
    accent: root.accent
    verticalPadding: Style.space(2)
    Keys.onEscapePressed: function(event) {
      focus = false
      root.releaseInputFocus()
      event.accepted = true
    }
  }

  Row {
    width: parent.width
    spacing: Style.space(8)

    PlainText {
      anchors.verticalCenter: parent.verticalCenter
      width: parent.width - thanksBtn.implicitWidth - closeBtn.implicitWidth - Style.space(16)
      text: root.tr("settings.title")
      color: root.accent
      font.pixelSize: Style.font.bodySmall
      font.bold: true
    }

    Small {
      id: thanksBtn
      text: "♥  " + root.tr("thanks.open")
      onClicked: root.thanksRequested()
    }

    Small {
      id: closeBtn
      text: root.tr("page.back")
      onClicked: root.closeRequested()
    }
  }

  Row {
    width: parent.width
    spacing: Style.space(20)

    // ── LEFT: you, the AI, senses ──
    Column {
      width: Math.floor((parent.width - parent.spacing) / 2)
      spacing: Style.space(7)

      Section { title: root.tr("settings.you") }

      Row {
        width: parent.width
        spacing: Style.space(6)

        Entry {
          id: nameInput
          width: parent.width - nameSave.implicitWidth - parent.spacing
          maximumLength: 32
          placeholderText: root.service ? root.service.playerName : ""
          onAccepted: root.saveName()
        }
        Small {
          id: nameSave
          anchors.verticalCenter: parent.verticalCenter
          text: root.tr("settings.rename")
          enabled: nameInput.text.trim() !== ""
          opacity: enabled ? 1.0 : 0.45
          onClicked: root.saveName()
        }
      }

      Section { title: root.tr("settings.phone") }

      Row {
        width: parent.width
        spacing: Style.space(6)

        Note {
          anchors.verticalCenter: parent.verticalCenter
          width: parent.width - phoneBtn.implicitWidth - parent.spacing
          text: root.tr("settings.phoneNote")
        }
        Small {
          id: phoneBtn
          anchors.verticalCenter: parent.verticalCenter
          text: root.tr("settings.phoneConnect")
          onClicked: root.phoneRequested()
        }
      }

      Section {
        title: root.tr("settings.ai")
        note: root.service && root.service.ollamaWarm ? root.tr("settings.aiReady") : ""
      }

      Note {
        visible: root.aiProblem !== ""
        text: root.tr(root.aiProblem === "offline" ? "settings.aiOffline"
          : (root.aiProblem === "model-missing" ? "settings.aiMissing" : "settings.aiTrouble"))
        color: root.warning
      }

      Row {
        visible: root.aiCommand !== ""
        width: parent.width
        spacing: Style.space(6)

        PlainText {
          anchors.verticalCenter: parent.verticalCenter
          width: parent.width - copyBtn.implicitWidth - parent.spacing
          text: "$ " + root.aiCommand
          color: root.foreground
          font.pixelSize: Style.font.caption
          elide: Text.ElideRight
        }
        Small {
          id: copyBtn
          text: root.tr("talk.copy")
          onClicked: root.service.copyText(root.aiCommand)
        }
      }

      Flow {
        visible: root.models.length > 0
        width: parent.width
        spacing: Style.space(4)

        Repeater {
          model: root.models.slice(0, 12)

          Small {
            required property var modelData
            readonly property bool current: modelData === root.model || modelData === root.model + ":latest"
            text: Model.plainText(modelData, 36)
            selected: current
            foreground: current ? root.goodGreen : root.foreground
            onClicked: if (!current && root.service) root.service.setOllamaModel(modelData)
          }
        }
      }

      Row {
        visible: root.models.length === 0
        width: parent.width
        spacing: Style.space(6)

        Entry {
          id: modelInput
          width: parent.width - modelSave.implicitWidth - parent.spacing
          maximumLength: 64
          placeholderText: root.model
          onAccepted: root.saveModel()
        }
        Small {
          id: modelSave
          anchors.verticalCenter: parent.verticalCenter
          text: root.tr("settings.useModel")
          enabled: modelInput.text.trim() !== ""
          opacity: enabled ? 1.0 : 0.45
          onClicked: root.saveModel()
        }
      }

      Section { title: root.tr("settings.senses") }

      Note { text: root.tr("settings.sensesHint") }

      Toggle {
        label: root.tr("settings.weather")
        detail: on ? root.sensed("weather", root.senses.place ? "settings.weatherWait" : "settings.weatherNoPlace") : root.tr("settings.weatherNote")
        on: root.pref("desktopAwareness", true) && root.pref("weatherAwareness", true)
        onToggled: if (root.service) root.service.setSense("weatherAwareness", !on)
      }
      Toggle {
        label: root.tr("settings.media")
        detail: on ? root.sensed("media", "settings.mediaNone") : ""
        on: root.pref("desktopAwareness", true) && root.pref("mediaAwareness", true)
        onToggled: if (root.service) root.service.setSense("mediaAwareness", !on)
      }
      Toggle {
        label: root.tr("settings.app")
        detail: on ? root.sensed("app", "settings.appNone") : ""
        on: root.pref("desktopAwareness", true) && root.pref("appAwareness", true)
        onToggled: if (root.service) root.service.setSense("appAwareness", !on)
      }
    }

    // ── RIGHT: desktop pet, alerts, backups ──
    Column {
      width: Math.floor((parent.width - parent.spacing) / 2)
      spacing: Style.space(7)

      Section { title: root.tr("settings.desktopPet") }

      Toggle {
        label: root.tr("settings.showPet")
        on: !!root.service && root.service.overlayVisible
        onToggled: if (root.service) root.service.toggleOverlay()
      }

      Grid {
        width: parent.width
        columns: 2
        spacing: Style.space(4)

        Repeater {
          model: ["top-left", "top-right", "bottom-left", "bottom-right"]

          Small {
            required property string modelData
            readonly property bool current: !!root.service && root.service.overlayCorner === modelData
            width: Math.floor((parent.width - Style.space(4)) / 2)
            text: root.tr("settings.corner." + modelData)
            selected: current
            foreground: current ? root.goodGreen : root.foreground
            onClicked: if (root.service) root.service.setOverlayCorner(modelData)
          }
        }
      }

      Toggle {
        label: root.tr("settings.aboveWindows")
        on: !root.service || root.service.overlayLayer === "top"
        onToggled: if (root.service) root.service.setOverlayLayer(on ? "bottom" : "top")
      }

      Row {
        id: opacityRow
        readonly property int value: root.service ? root.service.overlayOpacity : 85
        width: parent.width
        spacing: Style.space(4)

        PlainText {
          anchors.verticalCenter: parent.verticalCenter
          width: parent.width - (minus.width + plus.width + opacityText.width + parent.spacing * 3)
          text: root.tr("settings.opacity")
          color: root.foreground
          font.pixelSize: Style.font.caption
        }
        Small {
          id: minus
          text: "-"
          onClicked: if (root.service) root.service.setOverlayOpacity(Math.max(0, Math.ceil(opacityRow.value / 10) * 10 - 10))
        }
        PlainText {
          id: opacityText
          anchors.verticalCenter: parent.verticalCenter
          width: Style.space(38)
          horizontalAlignment: Text.AlignHCenter
          text: Commons.I18n.formatNumber(opacityRow.value) + "%"
          color: root.accent
          font.pixelSize: Style.font.caption
          font.bold: true
        }
        Small {
          id: plus
          text: "+"
          onClicked: if (root.service) root.service.setOverlayOpacity(Math.min(100, Math.floor(opacityRow.value / 10) * 10 + 10))
        }
      }

      Section { title: root.tr("settings.alerts") }

      Toggle {
        label: root.tr("settings.popups")
        detail: root.tr("settings.popupsNote")
        on: !root.service || root.service.notificationsEnabled
        onToggled: if (root.service) root.service.toggleNotifications()
      }
      Toggle {
        label: root.tr("settings.boot")
        on: root.pref("bootAnimation", true)
        onToggled: root.flip("bootAnimation")
      }

      Section {
        title: root.tr("settings.backups")
        note: root.backups.length > 0 ? root.tr("settings.backupsNote") : ""
      }

      Note {
        visible: root.backups.length === 0
        text: root.tr("settings.backupsNone")
      }

      Column {
        width: parent.width

        Repeater {
          model: root.backups

          ListRow {
            required property var modelData
            readonly property bool asking: root.confirmBackup === modelData.id
            height: Style.space(22)
            title: new Date(Number(modelData.time) || 0).toLocaleString(Qt.locale(), Locale.ShortFormat)
            meta: root.tr(asking ? "settings.restoreConfirm" : "settings.restore")
            metaColor: asking ? root.urgent : root.dim
            selected: asking
            tone: asking ? root.urgent : root.accent
            foreground: root.foreground
            dim: root.dim
            onClicked: {
              if (asking && root.service) root.service.restoreBackup(modelData.id)
              root.confirmBackup = asking ? "" : modelData.id
            }
          }
        }
      }
    }
  }
}
