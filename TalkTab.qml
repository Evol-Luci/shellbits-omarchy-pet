import QtQuick
import QtQuick.Controls
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "Model.js" as Model

Column {
  id: root

  // Height of the tab viewport; panes stretch so the frame never ends half-empty
  property real fillHeight: 0

  property var service: null
  property var strings: null
  property var semPalette: null
  property color foreground: Commons.Color.popups.text
  property color accent: Commons.Color.accent
  property color warning: Commons.Color.warning
  property color urgent: Commons.Color.urgent
  readonly property var sem: semPalette || Model.semanticPalette(Commons.Color.popups.background, {
    background: Commons.Color.popups.background,
    foreground: root.foreground,
    muted: Commons.Color.muted,
    accent: root.accent,
    warning: root.warning,
    urgent: root.urgent
  })
  property color dim: sem.dim

  readonly property color amberColor: sem.gold
  readonly property color onlineGreen: sem.green
  readonly property bool textInputActive: chatInput.activeFocus || noteInput.activeFocus
  readonly property var logList: service && Array.isArray(service.chatLog) ? service.chatLog : []
  readonly property var factsList: service && Array.isArray(service.facts) ? service.facts : []
  readonly property bool busy: !!service && service.talkBusy
  readonly property string problem: service && !service.talkBusy ? service.talkProblem : ""
  readonly property string fixCommand: Model.chatFixCommand(problem, service ? service.ollamaModel : "")
  property bool notesOpen: false
  property bool confirmForget: false
  // Shared care-action list (daemon src/buddy/careActions.ts); new actions show up here automatically
  readonly property var careList: service && Array.isArray(service.careActions) && service.careActions.length > 0
    ? service.careActions : Model.normalizeCareActions(null)
  readonly property string unitName: service && service.companionName ? service.companionName : "SHELLBIT"
  readonly property string unitSpecies: service && service.companionSpecies ? service.companionSpecies : "UNKNOWN"
  readonly property string unitPersonality: service && service.companionPersonality ? service.companionPersonality : ""
  readonly property string miniSpriteText: {
    if (!service || !Array.isArray(service.spriteFrames) || service.spriteFrames.length === 0) return ""
    return Model.formatSprite(service.spriteFrames[0])
  }
  readonly property color spriteColor: {
    var pal = {
      background: Commons.Color.popups.background,
      foreground: root.foreground,
      muted: root.dim,
      accent: root.accent,
      warning: root.warning,
      urgent: root.urgent
    }
    if (typeof Model.personalityColor === "function" && root.unitPersonality !== "") {
      return Model.personalityColor(root.unitPersonality, pal)
    }
    return Model.rarityColor(service ? service.companionRarity : "common", service ? service.companionDiamondTier : "", pal)
  }

  signal releaseInputFocus()

  spacing: Style.space(6)

  function focusInput() {
    chatInput.forceActiveFocus()
  }

  onVisibleChanged: {
    if (visible && logFlick.pinnedToBottom) {
      Qt.callLater(logFlick.scrollToBottom)
    }
  }

  function tr(key) {
    return strings ? strings.t(key) : key
  }

  // Chats carry both sides already; events are one tagged line
  function describeEntry(entry) {
    if (entry && entry.kind === "chat") {
      return {
        context: "", careText: "",
        speaker: root.tr("talk.speakerAdmin"), text: Model.plainText(entry.user, 500),
        isAdmin: true, isSystem: false,
        replySpeaker: root.unitName.toUpperCase(), replyText: Model.plainText(entry.reply, 1000)
      }
    }
    return parseMemory(entry ? entry.line : "")
  }

  // "proactive" and friends are internal names; say what happened instead
  function tagLabel(tag) {
    if (tag === "" || /^DM /.test(tag)) return tag
    if (/^race_/.test(tag)) return root.tr("talk.tag.race")
    if (/^(play|playdate|bytestack)/.test(tag)) return root.tr("talk.tag.play")
    var known = { proactive: 1, introduce: 1, login_streak: 1, startup: 1, memory_reflection: 1, anomaly: 1, anomaly_discovery: 1 }
    return known[tag] ? root.tr("talk.tag." + tag) : ""
  }

  function parseMemory(raw) {
    if (typeof Model.parseMemoryLine === "function") {
      var parsed = Model.parseMemoryLine(raw)
      if (parsed && typeof parsed === "object") {
        var tag = Model.plainText(parsed.tag || "", 48)
        var isSys = parsed.isSystem === true
        var sp = Model.plainText(parsed.speaker || "", 24)
        var bodyText = Model.plainText(parsed.body !== undefined ? parsed.body : (parsed.text || raw), 320)
        var spUpper = sp.toUpperCase()
        // In ShellBits pet-context, "User:" is the admin and "You:" / "You said:" is the companion itself
        var isUser = !isSys && (spUpper === "ADMIN" || spUpper === "USER" || spUpper === "HUMAN")
        var isCompanionSelf = !isSys && (spUpper === "YOU" || spUpper === "YOU SAID" || spUpper === "I REPLIED" || sp === "")
        var rSp = Model.plainText(parsed.replySpeaker || "", 24)
        var rSpUpper = rSp.toUpperCase()
        var rIsSelf = rSpUpper === "YOU" || rSpUpper === "YOU SAID" || rSpUpper === "I REPLIED" || rSp === ""
        var replyText = Model.plainText(parsed.replyBody || "", 500)
        var speakerStr = isSys
          ? (tag !== "" ? tag.toUpperCase() : root.tr("talk.speakerSystem"))
          : (isUser ? root.tr("talk.speakerAdmin") : (isCompanionSelf ? root.unitName.toUpperCase() : sp.toUpperCase()))
        return {
          context: tagLabel(tag),
          careText: isSys ? "" : Model.careLogText(root.careList,
            tag, root.service ? root.service.playerName : "ADMIN", root.unitName.toUpperCase()),
          speaker: speakerStr,
          text: bodyText,
          isAdmin: isUser,
          isSystem: isSys,
          replySpeaker: replyText !== "" ? (rIsSelf ? root.unitName.toUpperCase() : rSp.toUpperCase()) : "",
          replyText: replyText
        }
      }
    }
    var clean = Model.plainText(raw, 320)
    return {
      context: "",
      careText: "",
      speaker: root.tr("talk.speakerSystem"),
      text: clean,
      isAdmin: false,
      isSystem: true,
      replySpeaker: "",
      replyText: ""
    }
  }

  function pinLog() {
    logFlick.pinnedToBottom = true
    logFlick.scrollToBottom()
    Qt.callLater(logFlick.scrollToBottom)
  }

  function send(msg) {
    if (!service || service.talkBusy || msg.trim() === "") return
    notesOpen = false
    service.talk(msg.trim())
    pinLog()
  }

  function submitMessage() {
    if (busy) return
    send(chatInput.text)
    chatInput.text = ""
  }

  function retry() {
    if (service) send(service.talkMessage)
  }

  function submitNote() {
    if (!service || noteInput.text.trim() === "") return
    service.addFact(noteInput.text)
    noteInput.text = ""
  }

  // A failed message goes back in the box so nothing typed is lost
  onProblemChanged: {
    if (problem !== "" && service && chatInput.text === "") chatInput.text = service.talkMessage
  }

  onNotesOpenChanged: confirmForget = false

  // Care actions keep the chat pinned so the pet's reaction lands in view
  function runCareAction(actionId) {
    if (!service) return
    service.careAction(actionId)
    logFlick.pinnedToBottom = true
    Qt.callLater(logFlick.scrollToBottom)
  }

  // ── TOP UNIT TELEMETRY STRIP ─────────────────────────────────────
  Rectangle {
    id: unitStrip
    width: parent.width
    implicitHeight: Math.max(Style.space(76), unitStripRow.implicitHeight + Style.space(12))
    radius: 0
    color: Util.alpha(Commons.Color.popups.background, 0.5)
    border.width: 1
    border.color: Util.alpha(root.accent, 0.45)

    Row {
      id: unitStripRow
      anchors.left: parent.left
      anchors.right: parent.right
      anchors.verticalCenter: parent.verticalCenter
      anchors.margins: Style.space(8)
      spacing: Style.space(10)

      // Mini live ASCII sprite
      Item {
        id: miniSprite
        width: Style.space(78)
        height: miniSpriteGlyph.implicitHeight
        anchors.verticalCenter: parent.verticalCenter

        PlainText {
          id: miniSpriteGlyph
          anchors.horizontalCenter: parent.horizontalCenter
          anchors.verticalCenter: parent.verticalCenter
          LayoutMirroring.enabled: false
          horizontalAlignment: Text.AlignLeft
          text: root.miniSpriteText
          color: root.spriteColor
          font.pixelSize: Math.max(8, Style.font.caption - 1)
          lineHeight: 0.85
        }
      }

      // Unit designation + species/personality
      Column {
        width: parent.width - miniSprite.width - statusCol.implicitWidth - Style.space(20)
        anchors.verticalCenter: parent.verticalCenter
        spacing: Style.space(3)

        PlainText {
          width: parent.width
          text: root.tr("talk.unitTag").arg(root.unitName.toUpperCase())
          color: root.accent
          font.pixelSize: Style.font.bodySmall
          font.bold: true
          elide: Text.ElideRight
        }

        PlainText {
          width: parent.width
          text: root.unitPersonality !== ""
            ? root.tr("talk.unitSub").arg(root.unitSpecies.toUpperCase()).arg(root.unitPersonality.toUpperCase())
            : root.unitSpecies.toUpperCase()
          color: root.foreground
          font.pixelSize: Style.font.caption
          elide: Text.ElideRight
        }

        PlainText {
          width: parent.width
          text: root.tr("talk.modelTag").arg(
            root.service && root.service.ollamaModel !== ""
              ? root.service.ollamaModel
              : root.tr("talk.modelDefault")
          )
          color: root.dim
          font.pixelSize: Style.font.caption
          elide: Text.ElideRight
        }
      }

      // Right status telemetry
      Column {
        id: statusCol
        anchors.verticalCenter: parent.verticalCenter
        spacing: Style.space(2)

        PlainText {
          anchors.right: parent.right
          readonly property string trouble: root.service ? root.service.ollamaProblem : ""
          text: root.tr(root.service && root.service.ollamaWarm ? "talk.sysStatusOnline"
            : (trouble === "offline" ? "talk.sysStatusOffline"
              : (trouble === "model-missing" ? "talk.sysStatusNoModel" : "talk.sysStatusStandby")))
          color: root.service && root.service.ollamaWarm ? root.onlineGreen
            : (trouble !== "" ? root.warning : root.dim)
          font.pixelSize: Style.font.caption
          font.bold: true
        }

        Button {
          anchors.right: parent.right
          text: root.notesOpen ? root.tr("talk.notesClose")
            : root.tr("talk.notesOpen").arg(Commons.I18n.formatNumber(root.factsList.length))
          foreground: root.foreground
          accent: root.accent
          selected: root.notesOpen
          bordered: true
          fontSize: Style.font.caption
          horizontalPadding: Style.space(7)
          verticalPadding: Style.space(2)
          onClicked: root.notesOpen = !root.notesOpen
        }
      }
    }
  }

  // ── FRAMED SCROLLABLE NEURAL LOG HISTORY ─────────────────────────
  Rectangle {
    width: parent.width
    // Log stretches to fill the frame below the strip, input bar and chips
    height: Math.max(Style.space(200), root.fillHeight - unitStrip.height - inputBar.height
      - quickChips.height - careStrip.height - root.spacing * 4)
    radius: 0
    color: Util.alpha(Commons.Color.popups.background, 0.7)
    border.width: 1
    border.color: Util.alpha(root.foreground, 0.25)

    // ── Notes: what every ShellBit knows about the player ──
    Column {
      visible: root.notesOpen
      anchors.fill: parent
      anchors.margins: Style.space(8)
      spacing: Style.space(6)

      SectionHeader {
        title: root.tr("talk.notesTitle")
        note: root.tr("talk.notesCount").arg(Commons.I18n.formatNumber(root.factsList.length))
        tone: root.accent
        dim: root.dim
      }

      PlainText {
        width: parent.width
        text: root.tr("talk.notesHint")
        color: root.dim
        font.pixelSize: Style.font.caption
        wrapMode: Text.WordWrap
      }

      Flickable {
        width: parent.width
        height: Math.max(Style.space(40), parent.height - y - noteRow.height - forgetBtn.height - Style.space(12))
        contentHeight: factCol.implicitHeight
        clip: true
        boundsBehavior: Flickable.StopAtBounds
        ScrollBar.vertical: ScrollBar { policy: ScrollBar.AsNeeded }

        Column {
          id: factCol
          width: parent.width

          Repeater {
            model: root.factsList

            ListRow {
              required property var modelData
              title: Model.plainText(modelData, 120)
              meta: root.tr("talk.noteRemove")
              metaColor: root.dim
              tone: root.accent
              foreground: root.foreground
              dim: root.dim
              onClicked: if (root.service) root.service.removeFact(modelData)
            }
          }
        }
      }

      Row {
        id: noteRow
        width: parent.width
        spacing: Style.space(6)

        TextField {
          id: noteInput
          width: parent.width - noteAdd.implicitWidth - parent.spacing
          foreground: root.foreground
          accent: root.accent
          verticalPadding: Style.space(3)
          maximumLength: 120
          placeholderText: root.tr("talk.notePlaceholder")
          onAccepted: root.submitNote()
          Keys.onEscapePressed: function(event) {
            noteInput.focus = false
            root.releaseInputFocus()
            event.accepted = true
          }
        }

        Button {
          id: noteAdd
          text: root.tr("talk.noteAdd")
          foreground: root.foreground
          accent: root.accent
          bordered: true
          fontSize: Style.font.caption
          horizontalPadding: Style.space(10)
          verticalPadding: Style.space(3)
          enabled: noteInput.text.trim() !== ""
          opacity: enabled ? 1.0 : 0.45
          onClicked: root.submitNote()
        }
      }

      Button {
        id: forgetBtn
        text: root.confirmForget ? root.tr("talk.forgetConfirm") : root.tr("talk.forget").arg(root.unitName)
        foreground: root.confirmForget ? root.urgent : root.foreground
        accent: root.urgent
        selected: root.confirmForget
        bordered: true
        fontSize: Style.font.caption
        horizontalPadding: Style.space(10)
        verticalPadding: Style.space(3)
        onClicked: {
          if (root.confirmForget && root.service) root.service.forgetChats()
          root.confirmForget = !root.confirmForget
        }
      }
    }

    Flickable {
      id: logFlick
      visible: !root.notesOpen
      anchors.fill: parent
      anchors.margins: Style.space(8)
      contentWidth: width
      contentHeight: logCol.implicitHeight
      clip: true
      boundsBehavior: Flickable.StopAtBounds
      flickableDirection: Flickable.VerticalFlick
      ScrollBar.vertical: ScrollBar { policy: ScrollBar.AsNeeded }

      property bool pinnedToBottom: true
      property bool _autoScrolling: false

      function scrollToBottom() {
        _autoScrolling = true
        contentY = Math.max(0, Math.max(contentHeight, logCol.implicitHeight) - height)
        _autoScrolling = false
      }

      onContentYChanged: {
        if (_autoScrolling) return
        var maxY = Math.max(0, contentHeight - height)
        pinnedToBottom = (maxY - contentY) <= Style.space(12)
      }

      onHeightChanged: {
        if (pinnedToBottom) Qt.callLater(scrollToBottom)
      }

      Component.onCompleted: {
        if (pinnedToBottom) Qt.callLater(scrollToBottom)
      }

      Column {
        id: logCol
        width: logFlick.width - Style.space(8)
        spacing: Style.space(7)

        onImplicitHeightChanged: {
          if (logFlick.pinnedToBottom) Qt.callLater(logFlick.scrollToBottom)
        }

        PlainText {
          visible: root.logList.length === 0 && !root.busy && root.problem === ""
          width: parent.width
          text: root.tr("talk.emptyLog").arg(root.unitName)
          color: root.dim
          font.pixelSize: Style.font.caption
          wrapMode: Text.WordWrap
        }

        Repeater {
          model: root.logList

          Column {
            id: memEntry
            required property var modelData
            readonly property var parsed: root.describeEntry(modelData)
            width: logCol.width
            spacing: Style.space(2)

            PlainText {
              visible: (memEntry.parsed.context !== "" || memEntry.parsed.careText !== "") && !memEntry.parsed.isSystem
              width: parent.width
              text: memEntry.parsed.careText !== ""
                ? "* " + memEntry.parsed.careText + " *"
                : "*" + memEntry.parsed.context + "*"
              color: root.dim
              font.pixelSize: Style.font.caption
              font.italic: true
              elide: Text.ElideRight
            }

            Row {
              width: parent.width
              spacing: Style.space(6)

              PlainText {
                id: timeLabel
                width: Style.space(38)
                text: Model.logTime(memEntry.modelData.t, 0) || "--:--"
                color: root.dim
                font.pixelSize: Style.font.caption
              }

              PlainText {
                id: speakerLabel
                text: memEntry.parsed.speaker + ":"
                color: memEntry.parsed.isSystem
                  ? root.dim
                  : (memEntry.parsed.isAdmin ? root.amberColor : root.accent)
                font.pixelSize: Style.font.caption
                font.bold: !memEntry.parsed.isSystem
              }

              PlainText {
                width: Math.max(Style.space(80), parent.width - timeLabel.width - speakerLabel.implicitWidth - Style.space(12))
                text: memEntry.parsed.text
                color: memEntry.parsed.isSystem
                  ? Util.alpha(root.foreground, 0.68)
                  : (memEntry.parsed.isAdmin ? Util.alpha(root.foreground, 0.8) : root.foreground)
                font.pixelSize: Style.font.caption
                font.italic: memEntry.parsed.isSystem
                wrapMode: Text.WordWrap
              }
            }

            Row {
              visible: memEntry.parsed.replyText !== ""
              width: parent.width
              spacing: Style.space(6)

              Item {
                width: timeLabel.width
                height: 1
              }

              PlainText {
                id: replySpeakerLabel
                text: memEntry.parsed.replySpeaker + ":"
                color: root.accent
                font.pixelSize: Style.font.caption
                font.bold: true
              }

              PlainText {
                width: Math.max(Style.space(80), parent.width - timeLabel.width - replySpeakerLabel.implicitWidth - Style.space(12))
                text: memEntry.parsed.replyText
                color: root.foreground
                font.pixelSize: Style.font.caption
                wrapMode: Text.WordWrap
              }
            }
          }
        }

        // The message being answered, with the reply as it is written
        Rectangle {
          visible: root.busy
          width: parent.width
          implicitHeight: liveReplyCol.implicitHeight + Style.space(10)
          radius: 0
          color: Util.alpha(root.accent, 0.1)
          border.width: 1
          border.color: Util.alpha(root.accent, 0.55)

          Column {
            id: liveReplyCol
            anchors.left: parent.left
            anchors.right: parent.right
            anchors.verticalCenter: parent.verticalCenter
            anchors.margins: Style.space(6)
            spacing: Style.space(3)

            PlainText {
              width: parent.width
              text: root.tr("talk.speakerAdmin") + ": " + (root.service ? root.service.talkMessage : "")
              color: root.amberColor
              font.pixelSize: Style.font.caption
              wrapMode: Text.WordWrap
            }

            PlainText {
              readonly property string partial: root.service ? root.service.talkPartial : ""
              width: parent.width
              text: root.unitName.toUpperCase() + ": " + (partial !== "" ? partial + "▌" : ".".repeat(1 + typingTimer.step % 3))
              color: root.foreground
              font.pixelSize: Style.font.caption
              wrapMode: Text.WordWrap
              onPartialChanged: if (partial !== "") Qt.callLater(root.pinLog)
            }

            PlainText {
              visible: typingTimer.step >= 14 && !!root.service && root.service.talkPartial === ""
              width: parent.width
              text: root.tr("talk.waking")
              color: root.dim
              font.pixelSize: Style.font.caption
              wrapMode: Text.WordWrap
            }
          }

          Timer {
            id: typingTimer
            property int step: 0
            interval: 500
            repeat: true
            running: root.busy
            onRunningChanged: step = 0
            onTriggered: step++
          }
        }

        // What went wrong, how to fix it, and one press to try again
        Rectangle {
          visible: root.problem !== ""
          width: parent.width
          implicitHeight: problemCol.implicitHeight + Style.space(12)
          radius: 0
          color: Util.alpha(root.warning, 0.08)
          border.width: 1
          border.color: root.warning

          Column {
            id: problemCol
            anchors.left: parent.left
            anchors.right: parent.right
            anchors.verticalCenter: parent.verticalCenter
            anchors.margins: Style.space(8)
            spacing: Style.space(5)

            PlainText {
              width: parent.width
              text: root.problem !== "" ? root.tr("talk.problem." + root.problem).arg(root.unitName) : ""
              color: root.warning
              font.pixelSize: Style.font.caption
              font.bold: true
              wrapMode: Text.WordWrap
            }

            PlainText {
              visible: root.fixCommand !== ""
              width: parent.width
              text: root.tr("talk.fixWith").arg(root.fixCommand)
              color: root.foreground
              font.pixelSize: Style.font.caption
              wrapMode: Text.WordWrap
            }

            Row {
              spacing: Style.space(6)

              Repeater {
                model: root.fixCommand !== "" ? ["retry", "copy", "dismiss"] : ["retry", "dismiss"]

                Button {
                  required property string modelData
                  text: root.tr("talk." + modelData)
                  foreground: root.foreground
                  accent: root.warning
                  selected: modelData === "retry"
                  bordered: true
                  fontSize: Style.font.caption
                  horizontalPadding: Style.space(10)
                  verticalPadding: Style.space(3)
                  onClicked: {
                    if (modelData === "copy") {
                      root.service.copyText(root.fixCommand)
                      return
                    }
                    if (chatInput.text === root.service.talkMessage) chatInput.text = ""
                    if (modelData === "retry") root.retry()
                    else root.service.dismissTalkProblem()
                  }
                }
              }
            }
          }
          onVisibleChanged: if (visible) Qt.callLater(root.pinLog)
        }
      }
    }
  }

  // ── CARE ACTION STRIP (feed / pet / clean / meds / future actions) ──
  Row {
    id: careStrip
    width: parent.width
    spacing: Style.space(5)
    visible: !!root.service && root.service.hasCompanion
    height: visible ? implicitHeight : 0

    PlainText {
      id: careLbl
      anchors.verticalCenter: parent.verticalCenter
      text: root.tr("talk.careLabel")
      color: root.dim
      font.pixelSize: Style.font.caption
      font.bold: true
    }

    Repeater {
      model: root.careList

      Button {
        required property var modelData
        readonly property bool blocked: modelData.state === "blocked"
        readonly property bool needed: modelData.state === "needed"
        readonly property color toneColor: modelData.tone === "urgent"
          ? root.urgent
          : (modelData.tone === "warning" ? root.warning : root.foreground)
        width: Math.floor((careStrip.width - careLbl.implicitWidth
          - careStrip.spacing * root.careList.length) / Math.max(1, root.careList.length))
        text: Model.careActionLabel(modelData)
        tooltipText: modelData.hint
        foreground: needed ? toneColor : root.foreground
        accent: needed ? toneColor : root.accent
        selected: needed
        bordered: true
        // Blocked stays clickable so the pet can say why (same as the INFO tab)
        opacity: blocked ? 0.55 : 1.0
        fontSize: Style.font.caption
        verticalPadding: Style.space(3)
        onClicked: root.runCareAction(modelData.id)

        Behavior on opacity { NumberAnimation { duration: Style.duration(120) } }
      }
    }
  }

  // ── AMBER-BORDERED ADMIN_INPUT COMMAND BAR ───────────────────────
  Rectangle {
    id: inputBar
    width: parent.width
    implicitHeight: inputRow.implicitHeight + Style.space(8)
    radius: 0
    color: Util.alpha(root.amberColor, 0.06)
    border.width: 1
    border.color: root.amberColor

    Row {
      id: inputRow
      anchors.left: parent.left
      anchors.right: parent.right
      anchors.verticalCenter: parent.verticalCenter
      anchors.margins: Style.space(4)
      spacing: Style.space(8)

      PlainText {
        id: adminPromptLbl
        anchors.verticalCenter: parent.verticalCenter
        text: root.tr("talk.adminPrompt")
        color: root.amberColor
        font.pixelSize: Style.font.caption
        font.bold: true
      }

      TextField {
        id: chatInput
        width: parent.width - adminPromptLbl.implicitWidth - sendBtn.implicitWidth - Style.space(16)
        foreground: root.foreground
        accent: root.amberColor
        verticalPadding: Style.space(3)
        maximumLength: 500
        placeholderText: root.tr("talk.placeholder").arg(root.unitName)
        // Stays open while the pet answers, so the next message can be typed
        enabled: !!root.service && root.service.hasCompanion
        onAccepted: root.submitMessage()
        Keys.onEscapePressed: function(event) {
          chatInput.focus = false
          root.releaseInputFocus()
          event.accepted = true
        }
      }

      Button {
        id: sendBtn
        anchors.verticalCenter: parent.verticalCenter
        text: root.busy ? root.tr("talk.stop") : root.tr("talk.send")
        foreground: root.amberColor
        accent: root.amberColor
        selected: true
        bordered: true
        fontSize: Style.font.caption
        horizontalPadding: Style.space(10)
        verticalPadding: Style.space(3)
        enabled: root.busy || (!!root.service && root.service.hasCompanion && chatInput.text.trim() !== "")
        opacity: enabled ? 1.0 : 0.45
        onClicked: root.busy ? root.service.cancelTalk() : root.submitMessage()
      }
    }
  }

  // ── 3 QUICK-PROMPT CHIPS ─────────────────────────────────────────
  Flow {
    id: quickChips
    width: parent.width
    spacing: Style.space(6)

    Repeater {
      model: ["talk.quick.status", "talk.quick.joke", "talk.quick.boost"]

      Button {
        required property string modelData
        text: root.tr(modelData)
        foreground: root.foreground
        accent: root.accent
        bordered: true
        fontSize: Style.font.caption
        horizontalPadding: Style.space(8)
        verticalPadding: Style.space(3)
        enabled: !!root.service && root.service.hasCompanion && !root.service.talkBusy
        opacity: enabled ? 1.0 : 0.45
        onClicked: root.send(root.tr(modelData))
      }
    }
  }
}
