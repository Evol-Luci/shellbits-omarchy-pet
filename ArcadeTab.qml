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

  property int selectedGameIdx: 0

  signal launchGameRequested(string gameId)

  readonly property color goldColor: sem.gold
  readonly property color goodGreen: sem.green
  readonly property var gamesList: service && Array.isArray(service.games) ? service.games : []
  readonly property var selectedGame: {
    if (gamesList.length === 0) return null
    var idx = Math.max(0, Math.min(selectedGameIdx, gamesList.length - 1))
    return gamesList[idx]
  }
  readonly property bool selUnlocked: !!selectedGame && selectedGame.unlocked === true
  readonly property int selBestScore: Math.max(0, Math.round(Number(selectedGame ? selectedGame.highScore : 0) || 0))
  readonly property string selBestTime: Model.formatSolveTime(selectedGame ? selectedGame.bestTimeMs : 0)
  readonly property bool selHasLifetimeNet: !!selectedGame && selectedGame.lifetimeNet !== null && selectedGame.lifetimeNet !== undefined && isFinite(Number(selectedGame.lifetimeNet))
  readonly property int selLifetimeNet: selHasLifetimeNet ? Math.round(Number(selectedGame.lifetimeNet)) : 0
  readonly property string selGameId: Model.sanitizeId(selectedGame ? selectedGame.id : "", 32)
  readonly property string selControls: Model.plainText(selectedGame ? (selectedGame.controls || "") : "", 180)
  readonly property string selRewards: Model.plainText(selectedGame ? (selectedGame.rewards || "") : "", 220)


  spacing: Style.space(6)

  function tr(key) {
    return strings ? strings.t(key) : key
  }

  function ensureSelectedVisible() {
    if (!gameFlick || gamesList.length === 0) return
    var idx = Math.max(0, Math.min(selectedGameIdx, gamesList.length - 1))
    var rowItem = gameRepeater.itemAt(idx)
    var step = Style.space(18) + Style.space(1)
    var topY = rowItem ? rowItem.y : (idx * step)
    var botY = rowItem ? (rowItem.y + rowItem.height) : (topY + Style.space(18))
    if (topY < gameFlick.contentY) {
      gameFlick.contentY = Math.max(0, topY)
    } else if (botY > gameFlick.contentY + gameFlick.height) {
      gameFlick.contentY = Math.max(0, botY - gameFlick.height)
    }
  }

  function moveSelection(dy) {
    if (gamesList.length === 0 || dy === 0) return
    var total = gamesList.length
    var cur = Math.max(0, Math.min(selectedGameIdx, total - 1))
    selectedGameIdx = (cur + (dy > 0 ? 1 : -1) + total) % total
    Qt.callLater(ensureSelectedVisible)
  }

  function launchSelected() {
    if (selUnlocked && selGameId !== "") {
      root.launchGameRequested(selGameId)
    }
  }

  // ── TOP 2-PANE FULL COGNITIVE SIMS MENU (ALL 21 GAMES VISIBLE) ───
  Row {
    width: parent.width
    height: Math.max(Style.space(390), root.fillHeight)
    spacing: Style.space(10)

    // Left: All 21 Cognitive Sim games in one crisp unclipped list
    Rectangle {
      width: Style.space(276)
      height: parent.height
      radius: 0
      color: Util.alpha(Commons.Color.popups.background, 0.55)
      border.width: 1
      border.color: Util.alpha(root.accent, 0.65)

      Column {
        anchors.fill: parent
        anchors.margins: Style.space(6)
        spacing: Style.space(2)

        SectionHeader {
          title: root.tr("arcade.listHeader")
          tone: root.accent
        }

        PlainText {
          visible: root.gamesList.length === 0
          width: parent.width
          text: root.tr("arcade.empty")
          color: root.dim
          font.pixelSize: Style.font.caption
        }

        Flickable {
          id: gameFlick
          visible: root.gamesList.length > 0
          width: parent.width
          height: parent.height - Style.space(16)
          contentWidth: width
          contentHeight: gameListCol.implicitHeight
          clip: true
          boundsBehavior: Flickable.StopAtBounds
          interactive: contentHeight > height
          ScrollBar.vertical: ScrollBar { policy: ScrollBar.AsNeeded }

          Column {
            id: gameListCol
            width: parent.width
            spacing: Style.space(1)

            Repeater {
              id: gameRepeater
              model: root.gamesList

              ListRow {
                id: gRow
                required property var modelData
                required property int index
                readonly property int best: Math.max(0, Math.round(Number(modelData ? modelData.highScore : 0) || 0))
                readonly property string rowGameId: Model.sanitizeId(modelData ? modelData.id : "", 32)

                // Rows share the list's height so all 21 sims fill the pane
                height: Math.max(Style.space(18), Math.floor((gameFlick.height + gameListCol.spacing)
                  / Math.max(1, root.gamesList.length)) - gameListCol.spacing)
                title: Model.plainText(modelData ? modelData.name : "", 30)
                meta: !locked && best > 0 ? Commons.I18n.formatNumber(best) : ""
                metaColor: selected ? root.goldColor : root.foreground
                selected: index === root.selectedGameIdx
                locked: !(modelData && modelData.unlocked === true)
                tone: root.accent
                foreground: root.foreground
                dim: root.dim
                onClicked: root.selectedGameIdx = index
                onDoubleClicked: if (!locked && rowGameId !== "") root.launchGameRequested(rowGameId)
              }
            }
          }
        }
      }
    }

    // Right: Full Gachon Game Inspector (matches COGNITIVE_SIM_EXE detail panel)
    Rectangle {
      width: parent.width - Style.space(276) - Style.space(10)
      height: parent.height
      radius: 0
      color: Util.alpha(Commons.Color.popups.background, 0.5)
      border.width: 1
      border.color: Util.alpha(root.foreground, 0.25)

      Column {
        id: gameDetailCol
        anchors.fill: parent
        anchors.margins: Style.space(12)
        spacing: Style.space(10)

        PlainText {
          visible: !!root.selectedGame
          width: parent.width
          text: Model.plainText(root.selectedGame ? root.selectedGame.name : "", 40)
          color: root.selUnlocked ? root.accent : root.dim
          font.pixelSize: Style.font.subtitle
          font.bold: true
          elide: Text.ElideRight
        }

        PlainText {
          visible: !!root.selectedGame && root.selUnlocked && root.selBestScore > 0
          width: parent.width
          text: root.tr("arcade.bestScoreDetail").arg(Commons.I18n.formatNumber(root.selBestScore))
          color: root.goldColor
          font.pixelSize: Style.font.bodySmall
          font.bold: true
        }

        PlainText {
          visible: !!root.selectedGame && root.selUnlocked && root.selBestTime !== ""
          width: parent.width
          text: root.tr("arcade.bestTimeDetail").arg(root.selBestTime)
          color: root.goldColor
          font.pixelSize: Style.font.bodySmall
          font.bold: true
        }

        PlainText {
          visible: !!root.selectedGame && root.selUnlocked && root.selHasLifetimeNet
          width: parent.width
          text: {
            var sign = root.selLifetimeNet >= 0 ? "+" : "-"
            return root.tr("arcade.lifetimeNet").arg(sign + Commons.I18n.formatNumber(Math.abs(root.selLifetimeNet)))
          }
          color: root.selLifetimeNet >= 0 ? root.goodGreen : root.urgent
          font.pixelSize: Style.font.bodySmall
          font.bold: true
        }

        PlainText {
          visible: !!root.selectedGame
          width: parent.width
          text: Model.plainText(root.selectedGame ? (root.selectedGame.description || "") : "", 360)
          color: root.foreground
          font.pixelSize: Style.font.bodySmall
          wrapMode: Text.WordWrap
          lineHeight: 1.2
        }

        // CONTROLS section
        Column {
          visible: !!root.selectedGame && root.selControls !== ""
          width: parent.width
          spacing: Style.space(2)

          PlainText {
            text: root.tr("arcade.controlsHeader")
            color: root.dim
            font.pixelSize: Style.font.caption
            font.bold: true
          }

          PlainText {
            width: parent.width
            text: root.selControls
            color: root.foreground
            font.pixelSize: Style.font.caption
            wrapMode: Text.WordWrap
          }
        }

        // REWARDS section
        Column {
          visible: !!root.selectedGame && root.selRewards !== ""
          width: parent.width
          spacing: Style.space(2)

          PlainText {
            text: root.tr("arcade.rewardsHeader")
            color: root.dim
            font.pixelSize: Style.font.caption
            font.bold: true
          }

          PlainText {
            width: parent.width
            text: root.selRewards
            color: root.foreground
            font.pixelSize: Style.font.caption
            wrapMode: Text.WordWrap
          }
        }

        // Unlock hint notice when locked
        Rectangle {
          visible: !!root.selectedGame && !root.selUnlocked
          width: parent.width
          implicitHeight: hintTxt.implicitHeight + Style.space(10)
          radius: 0
          color: Util.alpha(root.warning, 0.1)
          border.width: 1
          border.color: root.warning

          PlainText {
            id: hintTxt
            anchors.left: parent.left
            anchors.right: parent.right
            anchors.verticalCenter: parent.verticalCenter
            anchors.margins: Style.space(6)
            color: root.warning
            font.pixelSize: Style.font.caption
            wrapMode: Text.WordWrap
            text: root.tr("arcade.unlockReq").arg(
              Model.plainText(
                root.selectedGame && root.selectedGame.unlockHint
                  ? root.selectedGame.unlockHint
                  : root.tr("shop.locked"),
                160
              )
            )
          }
        }

        Item {
          width: 1
          height: Style.space(4)
        }

        Column {
          width: parent.width
          spacing: Style.space(5)

          Button {
            width: parent.width
            text: root.selUnlocked ? root.tr("arcade.launchBtn") : root.tr("shop.locked")
            foreground: root.selUnlocked ? root.accent : root.dim
            accent: root.accent
            selected: root.selUnlocked
            bordered: true
            fontSize: Style.font.bodySmall
            verticalPadding: Style.space(6)
            enabled: !!root.service && root.selUnlocked
            opacity: enabled ? 1.0 : 0.45
            onClicked: root.launchSelected()
          }

          PlainText {
            width: parent.width
            horizontalAlignment: Text.AlignHCenter
            text: root.tr("arcade.kbdHint")
            color: root.dim
            font.pixelSize: Style.font.caption
          }
        }

        // Arcade cabinet emblem carrying the selected sim's title
        Item {
          id: cabinetStage
          readonly property string art: Model.arcadeCabinet(root.selectedGame ? root.selectedGame.name : "")
          visible: !!root.selectedGame && Model.asciiFits(cabinetStage.art, width - Style.space(8), height - Style.space(4), Style.font.caption)
          width: parent.width
          height: Math.max(0, gameDetailCol.height - y)
          clip: true

          PlainText {
            anchors.centerIn: parent
            LayoutMirroring.enabled: false
            horizontalAlignment: Text.AlignLeft
            text: cabinetStage.art
            color: root.selUnlocked ? root.accent : root.dim
            opacity: root.selUnlocked ? 0.85 : 0.6
            font.pixelSize: Model.spriteFitPx(cabinetStage.art, cabinetStage.width - Style.space(8),
              cabinetStage.height - Style.space(4), Style.font.caption, Style.font.subtitle * 1.4)
            lineHeight: 1.08
          }
        }
      }
    }
  }
}
