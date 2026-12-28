export default {
  // Egg Snap: the match HUD, banners, result card and shop.
  'snap': {
    'play': { 'slam': 'テーブルをたたく', 'block': '今タップ！', 'dare': '一発勝負。できっこないね！', 'trick': 'トリックショット！', 'album': 'アルバム', 'unknown': 'まだかえっていない' },
    'yourTurn': 'あなたの番',
    'opponentTurn': '相手の番',
    'opponentThinking': '相手がねらっています…',
    'goalHint': '敵のコマを盤の外へ押し出そう！',
    'dragLesson': '自分のコマから後ろに引いて、はなすと発射します。',
    // "New!" card per stage idea (#base-29): five words at most.
    'idea': {
      'new': '新登場！',
      'tapAnywhere': 'どこでもタップ',
      'w1_1': '盤の外へはじき出せ！',
      'w1_2': 'ゴマを爆弾に変えよう！',
      'w1_3': 'バターはすべる。フライパンに注意！',
      'w1_4': 'フェンスは跳ね返す。ゴールはがら空き！',
      'w1_5': '巨大タマゴは横から打て！',
      'w2_1': '木箱は2回で壊れる！',
      'w2_2': '穴はコマを飲み込む！',
      'w2_3': 'ゴールは2倍！',
      'w2_4': 'ベルトが毎ターン運ぶ！',
      'w2_5': 'アームは回り続ける！',
      'w3_1': '氷の上ではコマが遠くまで滑る！',
      'w3_2': '雪がコマを止める！',
      'w3_3': '薄い氷は2回目で割れる！',
      'w3_4': '霜のコマは触れたものを凍らせる！',
      'w3_5': '氷の壁はまた生える！',
      'w4_1': 'グミでコマがピタッと止まる！',
      'w4_2': '硬いアメは強く当てると割れる！',
      'w4_3': 'うずに入ると、もう一方から出る！',
      'w4_4': '炭酸がコマの進路を曲げる！',
      'w4_5': 'キンググミは手下を出す！',
      'w5_1': '磁石が近くのコマを引き寄せる！',
      'w5_2': '反発ポストがコマをはじく！',
      'w5_3': '磁石コマはまわりを引っぱる！',
      'w5_4': 'スイッチで立つゲートが入れ替わる！',
      'w5_5': 'オーム博士が磁石を反転させる！',
      'w6_1': '角がない：端に注意！',
      'w6_2': '島がふたつ、橋はひとつ！',
      'w6_3': '外側のリングが崩れ落ちる！',
      'w6_4': 'タマゴがキミの特殊パックを持っている！',
      'w6_5': 'グランドマスターが盤面を変える！',
      'remix': '全ワールドのアイデアをミックス！'
    },
    // Phase D (#base-31..40): stars, result card, map, stage names, pass, achievements, first-win gift.
    'stars': {
      'win': '勝利',
      'keep': 'コマを{n}個残す',
      'quick': '{n}ショット以内'
    },
    'result': {
      'next': '次:',
      'nextButton': '次へ',
      'rematch': '再戦',
      'stages': 'ステージ',
      'newBest': '自己ベスト!',
      'worldSoon': 'ワールド{n}はもうすぐ!'
    },
    'map': {
      'title': 'ステージ',
      'world': 'ワールド{n}',
      'world1': 'おもちゃのテーブル',
      'world2': '作業場',
      'world3': '凍った池',
      'world4': 'おかし工場',
      'world5': 'マグネット研究所',
      'world6': '名人のテーブル',
      'remix': 'リミックス',
      'remixHint': 'グランドマスターを倒そう',
      'round': '{n}周目',
      'play': 'プレイ',
      'soon': '近日公開',
      'stage': 'ステージ{n}',
      'boss': 'ボス'
    },
    'stageName': {
      'w1_1': 'はじめの一弾き',
      'w1_2': '短い導火線',
      'w1_3': '朝ごはん',
      'w1_4': 'フェイスオフ',
      'divider': '仕切り壁',
      'pinball': 'ピンボールコーナー',
      'w1_5': 'ビッグ・ヨーク',
      'w2_1': '港',
      'w2_2': 'ミニゴルフ',
      'w2_3': 'キックオフ',
      'w2_4': 'レジ',
      'w2_5': 'ガッシャン',
      'w3_1': 'ブラックアイス',
      'w3_2': '雪だまり',
      'w3_3': '薄氷',
      'w3_4': 'フリーザー',
      'w3_5': '氷の女王',
      'w4_1': 'グミドロップ',
      'w4_2': '硬いアメ',
      'w4_3': 'ワームホール',
      'w4_4': '炭酸',
      'w4_5': 'キンググミ',
      'w5_1': '引力',
      'w5_2': '反発',
      'w5_3': '極性',
      'w5_4': '落とし戸',
      'w5_5': 'オーム博士',
      'w6_1': '十字の盤',
      'w6_2': 'アイランドホップ',
      'w6_3': '縮む盤',
      'w6_4': 'ミラーマッチ',
      'w6_5': 'グランドマスター',
      'remix': 'リミックス'
    },
    'pass': {
      'tierSkin': 'ティア{n}：{name}', 'skin': 'スキン', 'rareSkin': 'レアスキン',
      'title': 'デュエルパス',
      'perWin': '勝利ごと',
      'perKnockOff': '落とすごと',
      'perStar': '星ごと',
      'maxed': 'パス完了',
      'tier': 'ティア{n}：コイン{coins}枚',
      'tierChest': 'ティア{n}：宝箱、コイン{coins}枚'
    },
    'achSubtitle': '目標を達成してコインを獲得しよう。',
    'ach': {
      'firstWin': { 'name': '初勝利', 'desc': '初めての試合に勝つ。' },
      'wins10': { 'name': '連勝街道', 'desc': '10試合に勝つ。' },
      'wins50': { 'name': 'テーブル王者', 'desc': '50試合に勝つ。' },
      'wins200': { 'name': 'デュエルマスター', 'desc': '200試合に勝つ。' },
      'knock25': { 'name': 'はじき手', 'desc': '敵のコマを25個落とす。' },
      'knock200': { 'name': '掃除屋', 'desc': '敵のコマを200個落とす。' },
      'knock1000': { 'name': '盤面一掃', 'desc': '敵のコマを1,000個落とす。' },
      'stars5': { 'name': '期待の星', 'desc': '星を5個集める。' },
      'stars15': { 'name': '星コレクター', 'desc': 'ワールド1の星15個をすべて集める。' },
      'threeStar': { 'name': '完璧な一弾き', 'desc': '1つのステージで星3つを取る。' },
      'boss1': { 'name': 'ヨーク割り', 'desc': 'ビッグ・ヨークを倒す。' },
      'streak3': { 'name': 'ハットトリック', 'desc': '3連勝する。' },
      'streak5': { 'name': '止められない', 'desc': '5連勝する。' },
      'world1': { 'name': 'テーブルの英雄', 'desc': 'ワールド1の5ステージをすべてクリア。' },
      'boss2': { 'name': 'ボスブレイカー', 'desc': 'ボス戦に2回勝つ。' },
      'world2': { 'name': '作業場の英雄', 'desc': 'ワールド2までの10ステージをすべてクリア。' },
      'boss3': { 'name': 'アイスブレイカー', 'desc': 'ボス戦に3回勝つ。' },
      'world3': { 'name': '凍った池の英雄', 'desc': 'ワールド3までの15ステージをすべてクリア。' },
      'boss4': { 'name': 'シュガークラッシャー', 'desc': 'ボス戦に4回勝つ。' },
      'world4': { 'name': 'おかし工場の英雄', 'desc': 'ワールド4までの20ステージをすべてクリア。' },
      'boss5': { 'name': 'ポールブレイカー', 'desc': 'ボス戦に5回勝つ。' },
      'world5': { 'name': '研究所の英雄', 'desc': 'ワールド5までの25ステージをすべてクリア。' },
      'boss6': { 'name': 'チェックメイト', 'desc': 'ボス戦に6回勝つ。' },
      'world6': { 'name': 'グランドチャンピオン', 'desc': 'ワールド6までの30ステージをすべてクリア。' }
    },
    // Rewarded offers on the result card (#base-85): spoken labels only.
    'ad': {
      'doubleAria': '広告を見てコインを2倍にする',
      'bombAria': '広告を見て無料のボムゴマで再戦する'
    },
    'gift': {
      'title': '初勝利のプレゼント!',
      'body': 'このコマのスキンはあなたのもの。今すぐ着ける?',
      'later': 'あとで',
      'keepOld': '今のまま',
      'allSkins': 'すべてのスキン'
    },
    // Phase E (#base-41..48): special pucks, multi-kill callouts, pucks-left pips.
    'special': {
      'bomb': { 'name': 'ボムゴマ', 'desc': '最初の衝突で爆発し、近くのコマをまとめて吹き飛ばす。' },
      'glue': { 'name': 'ノリゴマ', 'desc': '止まった場所にくっつく。何にも押し出されない。' },
      'orbit': { 'name': 'オービットゴマ', 'desc': '最初の衝突のあと弧を描き、まとめてなぎ払う。' },
      'airstrike': { 'name': '空爆', 'desc': '飛行船がたまごのコマを爆撃。タップで投下。ターンは使わない。' }
    },
    'unit': {
      'light': { 'name': '羽根ゴマ', 'desc': '小さくて軽い。よく滑り、当てられると遠くへ飛ぶ。' },
      'freezer': { 'name': '霜ゴマ', 'desc': '強く当てたコマを凍らせ、1ターン休ませる。' },
      'splitter': { 'name': 'ジョーブレイカー', 'desc': '強く当てると2つの小さなかけらに割れる。' },
      'shard': { 'name': 'かけら', 'desc': '小さな半分。軽くて、すぐ止まる。' },
      'magnet': { 'name': '磁石ゴマ', 'desc': '動いている間、近くのコマを引きずっていく。' },
      'heavy': { 'name': 'ビッグ・ヨーク', 'desc': '大きくて重い。強く、できれば横から当てよう。爆弾では押されるだけ。' },
      'king': { 'name': 'キンググミ', 'desc': '重くて爆弾が効かない。数ターンごとに手下を呼ぶ。' },
      'ohm': { 'name': 'オーム博士', 'desc': '重くて爆弾が効かず、自身も磁石。毎ターンすべての磁石を反転させる。' },
      'master': { 'name': 'グランドマスター', 'desc': '巨大で重く、爆弾が効かない。パックを失うたびに盤面を2回変える。' }
    },
    'board': { 'title': 'ランキング', 'empty': '次の接続時にランキングを読み込みます。', 'you': 'あなた', 'wins': '{n}勝' },
    'specials': { 'title': 'スペシャルゴマ', 'tryIt': '試してみて！', 'have': '所持数 {n}', 'packWhat': '×{n}って何?', 'packHelp': '1回の購入で{name}が{n}個。試合中にタップしてから自分のパックをタップ。' },
    'airstrike': { 'packHelp': '1回の購入で{name}が{n}個。試合中、自分のターンにタップ。', 'drop': '爆弾を落とせ！', 'space': 'スペース', 'click': 'クリック', 'tap': 'タップ', 'auto': '待つと印のコマに落ちるよ' },
    'flag': { 'open': 'ステージメニュー', 'replay': 'ステージをやり直す', 'surrender': '降参', 'surrenderAsk': '降参する？負けになります', 'stages': 'ステージを変える', 'back': '続ける' },
    'track': { 'label': '次のスキン' },
    'wheel': { 'title': 'ラッキールーレット', 'spinning': '回転中…', 'respin': 'もう一回', 'continue': '続ける', 'wonCoins': 'コイン{mult}倍：+{coins}', 'wonSkin': '新スキン：{name}！+{coins}', 'wonBonus': 'ボーナス：+{coins}', 'newSkin': '新しいスキン！' },
    'multi': { 'double': 'ダブル！', 'triple': 'トリプル！', 'mega': 'メガ！', 'ouch': 'いたっ ×{n}' },
    'pips': { 'you': 'あなたのコマ：{n}', 'them': '相手のコマ：{n}' },
    // #base-76: Big Yolk's boss presentation.
    // World 3 (#worlds-11): every puck of the side to play is frozen.
    'frost': { 'skip': '凍った！ターンを飛ばす' },
    // World 6 (#worlds-28/30) callouts and the campaign ending (#worlds-30/31).
    'masters': { 'phase': 'フェーズ{n}', 'shrink': '盤が縮む！', 'goal': 'ゴール！2倍！' },
    'difficulty': { 'easy': 'かんたん', 'normal': 'ふつう', 'hard': 'むずかしい', 'next': '次の試合から反映されます。', 'hint': { 'easy': 'タマゴのミスが増え、自分のコマに当てることも。', 'normal': '公平な勝負：タマゴはステージ本来の強さで戦う。', 'hard': 'タマゴは正確にねらい、先を読む。' } },
    'ending': { 'title': 'テーブルの王者！', 'body': 'グランドマスターを倒した。国じゅうのタマゴがキミにひれ伏す！', 'remix': 'リミックスで遊ぶ' },
    'bossShow': {
      'title': 'ボス',
      'warn': 'ボスがねらっている！',
      'down': '{name}をたおした！'
    },
    // Phase H (#base-61..69): online 1v1 with a friend.
    'online': {
      'title': '友だちと対戦',
      'create': 'ルームを作る',
      'join': '参加',
      'codeLabel': 'ルームコード',
      'creating': 'ルームを開いています…',
      'waiting': '友だちを待っています…',
      'shareHint': 'リンクかコードを友だちに送ろう。',
      'copyLink': '招待リンクをコピー',
      'copied': 'コピーしました！',
      'shareTitle': '共有する',
      'shareCrazy': 'CrazyGamesのフレンド',
      'shareCrazyHint': 'フレンドはCrazyGamesのフレンドリストから参加できます。',
      'shareEmail': 'メール',
      'shareMessage': 'いっしょにEgg Snapで遊ぼう！ルーム {code}: {link}',
      'shareSubject': 'Egg Snapで対戦しよう',
      'expires': 'あと{s}秒で閉じます',
      'connecting': '接続中…',
      'joiningName': '{name}の試合に参加中…',
      'you': 'あなた',
      'friend': '友だち',
      'arena': 'アリーナ',
      'hostPicks': 'アリーナは友だちが選びます',
      'ready': '準備OK',
      'start': 'スタート',
      'waitingReady': '2人の準備を待っています…',
      'leave': '退出',
      'back': '戻る',
      'tryAgain': 'もう一度',
      'newRoom': '新しいルーム',
      'expired': '誰も来ませんでした。ルームを閉じました。',
      'reconnecting': '接続が切れました。友だちを待っています… {s}秒',
      'turnOf': '{name}の番',
      'surrender': '降参',
      'surrenderAsk': 'このラウンドを降参する？',
      'forfeitWin': '友だちが退出しました。あなたの勝ち！',
      'rematchWaiting': '{name}を待っています…',
      'lobby': 'ロビー',
      'emotes': 'エモート',
      'youWin': 'このラウンドはあなたの勝ち！',
      'theyWin': 'このラウンドは{name}の勝ち！',
      'youMatch': '試合はあなたの勝ち！',
      'theyMatch': '試合は{name}の勝ち！',
      'err': {
        'joinFailed': 'そのルームに接続できません。コードを確認してもう一度。',
        'createFailed': 'ルームを開けませんでした。接続を確認してください。',
        'versionMismatch': '友だちのゲームのバージョンが違います。2人ともページを再読み込みしてください。',
        'connectionLost': '接続が切れました。',
        'opponentLeft': '友だちが試合を抜けました。',
        'badCode': 'そのコードは正しくないようです。'
      },
      'emote': {
        'nice': 'ナイスショット！',
        'oops': 'おっと！',
        'wow': 'すごい！',
        'gg': 'いい勝負！'
      }
    },
    // Phase G (#base-57..60): local 2-player, modes and arenas.
    'versus': {
      'title': 'ゲームモード',
      'campaign': 'キャンペーン',
      'twoPlayers': '2人プレイ',
      'twoHint': '1台で向かい合って',
      'friend': '友だちと対戦',
      'arenaTitle': 'アリーナを選ぼう',
      'bestOf': '3本勝負',
      'player': 'プレイヤー{n}',
      'turn': 'プレイヤー{n}の番',
      'wins': 'プレイヤー{n}の勝ち！',
      'seriesWin': 'プレイヤー{n}がシリーズ優勝！',
      'next': '次のラウンド',
      'swap': 'サイドを交代',
      'arenas': 'アリーナ',
      'again': 'もう一度',
      'locked': 'キャンペーンで解放'
    },
    'youWin': '勝利！',
    'youLose': '敗北',
    'draw': '引き分け！',
    'rewards': '報酬',
    'shop': {
      'title': 'ショップ',
      'pucks': 'コマ',
      'boards': 'ボード',
      'specials': 'スペシャル',
      'equip': '装備',
      'equipped': '使用中',
      'rare': 'レア',
      'eggs': 'たまご',
      'watch': '視聴',
      'noVideo': '動画なし'
    },
    'skin': {
      'classic': 'クラシック',
      'neon': 'ネオンパルス',
      'gold': 'ロイヤルゴールド',
      'ruby': 'ルビーファイア',
      'emerald': 'エメラルド',
      'galaxy': 'ギャラクシー'
    },
    'eggSkin': {
      'pirate': 'かいぞく',
      'ninja': 'にんじゃ',
      'wizard': 'まほうつかい',
      'knight': 'きし',
      'viking': 'バイキング',
      'diver': 'せんすいし',
      'chef': 'コックさん',
      'panda': 'パンダ',
      'bee': 'マルハナバチ',
      'penguin': 'ペンギン',
      'kitten': 'こねこ',
      'princess': 'おひめさま',
      'king': 'おうさま',
      'robot': 'ロボット',
      'snowman': 'ゆきだるま',
      'vampire': 'ヴァンパイア',
      'rockstar': 'ロックスター',
      'frog': 'カエル',
      'dragon': 'こどもドラゴン',
      'surprise': 'ひみつのたまご',
      'dino': 'きょうりゅう',
      'strawberry': 'いちご',
      'mummy': 'ミイラ',
      'detective': 'たんてい',
      'bunny': 'うさぎ',
      'elf': 'サンタのエルフ',
      'halloween': 'ハロウィン',
      'boiled': 'ゆでたまご',
      'galactic': '銀河の標本',
      'chick': 'ひよこ',
      'cracked': 'ひび割れたから',
      'santa': 'サンタ',
      'candy': 'キャンディコーン',
      'unicorn': 'ユニコーン',
      'yolk': 'お日さま黄身',
      'eggtastic': 'エッグタスティック',
      'easter': 'イースターエッグ'
    },
    'boardSkin': {
      'wood': 'クラシックウッド',
      'marble': '大理石',
      'jade': '翡翠の神殿',
      'obsidian': '黒曜石',
      'neon': 'ネオングリッド',
      'elven': 'エルフの森',
      'wild': 'ワイルド王国',
      'stone': '石器時代',
      'steam': 'ぜんまい仕掛け',
      'high': '天空の城塞',
      'dark': '影の城'
    }
  },
  'ads': {
    'watch': '見る', 'revive': '復活', 'secondChance': 'セカンドチャンス', 'doubleCoins': '2× コイン', 'plusCoins': '+{n} コイン'
  },
  'achievements': {
    'title': '実績', 'subtitle': '生涯マイルストーンを達成してコイン獲得。', 'claim': '受取', 'claimAll': 'すべて受取', 'claimed': '受取済', 'progress': '{c} / {t}',
    'unlocked': '実績達成!',
    'items': {
      'kills100': { 'name': '最初の百', 'desc': '敵を100体倒す。' },
      'kills1k': { 'name': '討伐者', 'desc': '敵を1,000体倒す。' },
      'kills10k': { 'name': '殲滅者', 'desc': '敵を10,000体倒す。' },
      'wave10': { 'name': '防衛線の守り手', 'desc': 'ウェーブ10に到達。' },
      'wave25': { 'name': '前線指揮官', 'desc': 'ウェーブ25に到達。' },
      'wave50': { 'name': '戦争の覇者', 'desc': 'ウェーブ50に到達。' },
      'boss1': { 'name': '巨人殺し', 'desc': '最初のボスを倒す。' },
      'boss10': { 'name': 'ボスハンター', 'desc': 'ボスを10体倒す。' },
      'boss50': { 'name': '王殺し', 'desc': 'ボスを50体倒す。' },
      'merges50': { 'name': '合成家', 'desc': 'ユニットを50回マージ。' },
      'merges500': { 'name': 'マージの達人', 'desc': 'ユニットを500回マージ。' },
      'tier5': { 'name': '烈火の鍛冶', 'desc': 'ティア5ユニットを作る。' },
      'tier8': { 'name': '氷結の鍛冶', 'desc': 'ティア8ユニットを作る。' },
      'tier10': { 'name': '宇宙の鍛冶', 'desc': 'ティア10ユニットを作る。' },
      'fieldMerge1': { 'name': '野戦衛生兵', 'desc': '初のフィールドマージを行う。' },
      'fieldMerges25': { 'name': '戦場の鍛冶屋', 'desc': 'フィールドマージを25回行う。' },
      'combo10': { 'name': '大暴れ', 'desc': 'キルコンボ×10を達成。' },
      'combo25': { 'name': '止められない', 'desc': 'キルコンボ×25を達成。' },
      'waves100': { 'name': '歴戦の兵', 'desc': '累計100ウェーブをクリア。' },
      'waves500': { 'name': '終わらぬ戦い', 'desc': '累計500ウェーブをクリア。' },
      'tiles1k': { 'name': '世界の旅人', 'desc': '合計1,000マス進む。' },
      'tiles5k': { 'name': 'マラソンランナー', 'desc': '合計5,000マス進む。' },
      'tiles10k': { 'name': '長距離ランナー', 'desc': '合計10,000マス進む。' },
      'tiles100k': { 'name': '旅人', 'desc': '合計100,000マス進む。' },
      'stage5': { 'name': 'はじめの一歩', 'desc': 'ステージ5に到達する。' },
      'stage10': { 'name': '熟練者', 'desc': 'ステージ10に到達する。' },
      'stage20': { 'name': 'ベテラン', 'desc': 'ステージ20に到達する。' },
      'clears25': { 'name': 'クリア請負人', 'desc': '合計25ステージをクリアする。' },
      'clears100': { 'name': '百人隊長', 'desc': '合計100ステージをクリアする。' },
      'bestRun100': { 'name': 'スプリンター', 'desc': '1プレイで100マス進む。' },
      'bestRun250': { 'name': '距離の鬼', 'desc': '1プレイで250マス進む。' },
      'coins5k': { 'name': 'コインコレクター', 'desc': '合計5,000コインを集める。' },
      'coins50k': { 'name': '会計係', 'desc': '合計50,000コインを集める。' },
      'items50': { 'name': '開封者', 'desc': '合計50個のアイテムボックスを取る。' },
      'items250': { 'name': '収集家', 'desc': '合計250個のアイテムボックスを取る。' }
    }
  },
  'gameName': 'Merge Legions',
  'cancel': 'キャンセル',
  'close': '閉じる',
  'ok': 'OK',
  'continue': '続ける',
  'tapToContinue': 'タップして続ける',
  'clickToContinue': 'クリックして続ける',
  'stage': 'ステージ',
  'rewards': '報酬',
  'tip': 'ヒント',
  'crazyGamesOnly': 'このゲームは次でのみプレイできます',
  'startTouch': 'タップしてスタート',
  'startDesktop': 'クリックしてスタート',
  'startSubhint': '上へ転がろう — 方向を変えて穴や障害物を避けよう！',
  'hints': {
    'tapToTurn': 'タップで方向転換',
    'clickToTurn': 'クリック / スペースで方向転換'
  },
  'powerups': {
    'invuln': '無敵',
    'magnet': 'コインマグネット',
    'dodge': '回避マスター',
    'slowmo': 'スローモーション',
    'push': 'プッシュフォース',
   'racer': 'レーサー!' },
  'secondChance': {
    'title': '続ける？',
    'body': '短い広告を見て復活し、続けよう。',
    'watch': '見て続ける',
    'skip': 'スキップ'
  },
  'result': {
    'win': 'ステージクリア！',
    'lose': 'ゲームオーバー',
    'fell': '穴に落ちた！',
    'crashed': '障害物に衝突した！',
    'tiles': 'マス',
    'winReward': '（+{n} ステージボーナス込み）',
    'double': 'コイン2倍',
    'firstRunDouble': '2倍 — 本日初プレイ！',
   'almost': 'あと少し！残り {n} マス。', 'retry': 'リトライ', },
  'upgrades': {
    'title': 'アップグレード',
    'subtitle': 'コインを使って永続的に強化しよう。',
    'level': 'Lv.{n}',
    'maxedOut': '最大',
    'sellBack': '売却 +{n}',
    'spotlight': '使おう！',
    'unlocksAtStage': '🔒 ステージ {n}',
    'names': {
      'powerupDuration': 'パワーブースト',
      'magnetRange': 'マグネット範囲',
      'coinValue': 'コイン価値',
      'itemLuck': 'ラッキーボックス',
      'dodgeApprentice': '回避見習い',
      'deathMagnet': 'デスマグネット',
      'autoCollect': 'オートコレクト',
      'rollingBoulder': '転がる大岩'
    },
    'descriptions': {
      'powerupDuration': 'すべてのパワーアップが長く続く（レベルごとに+0.75秒）。',
      'magnetRange': 'コインマグネットの範囲が広がる。',
      'coinValue': '各コインの価値が上がる。',
      'itemLuck': 'アイテムボックスの出現頻度が上がる。',
      'dodgeApprentice': '危険なマスを1回自動回避、その後リチャージ（10秒、レベルごとに−0.5秒）。',
      'deathMagnet': '死亡時、4マス以内のすべてのコインを引き寄せる — 失うはずだったコインを回収する。',
      'autoCollect': '近くのマスからコインを常に集める — 永続的な1マスのコインマグネット。',
      'rollingBoulder': '箱の障害物を無傷で突き抜ける。'
    },
    'secondChance': {
      'name': 'セカンドチャンス',
      'description': '天使の翼で各ランを開始 — 衝突や落下を一度だけ耐える。使うまで有効。',
      'active': '発動中',
      'watch': '無料'
    }
  },
  'prism': {
    'spawn': '召喚',
    'instantSpawn': 'クイック召喚',
    'doubleDamage': 'ダメージ2倍',
    'freeGold': '戦争の宝箱',
    'gridFull': 'グリッドが満杯! マージか出撃で空きを作ろう!',
    'hintDrag': '同じユニットを重ねてマージ'
  },
  'welcomeBack': {
    'title': 'おかえりなさい、指揮官!',
    'body': '留守の間も軍団は戦い続けました:'
  },
  'battle': {
    'spellDesc': { 'heal': "全ユニットのHPを25%回復する。", 'reviveGuard': "30秒間、倒れたユニットは即座に全回復で復活する。", 'defender': "最強の近接ユニットを2分間タンク化：HP2倍、被ダメージ80%減。", 'meteor': "戦場に隕石を降らせ、すべての敵を吹き飛ばす。", 'warcry': "8秒間、軍のダメージ+60%、攻撃速度+30%。", 'legionCall': "最強ユニットの1段階下の霊体戦士を3体、20秒間召喚する。ユニットが倒れるとすばやくチャージされる。", 'executionerMark': "最もタフな敵に10秒間刻印：被ダメージ+75%、HP12%未満で即処刑。", 'soulPact': "最強ユニットに双子が生まれる — 次に強いユニットがその代償となる。再使用まで3分。" },
    'mutationWave': "変異ウェーブ！",
    'overrunSetbackHint': "この波は強すぎます。まずは簡単な波で軍を育てましょう。",
    'spells': { 'heal': "回復", 'reviveGuard': "復活の守り", 'defender': "守護者", 'warcry': "軍団の鬨の声", 'legionCall': "軍団召喚", 'executionerMark': "処刑人の刻印", 'soulPact': "魂の契約" },
    'pactNeedsSacrifice': "魂の契約には、生け贄にする下位ティアのユニットが戦場に必要です。",
    'bossNames': { 'b0': "貪食のグロルプ", 'b1': "スラッジフィスト王", 'b2': "マウジラ", 'b3': "門を喰らう者", 'b4': "グラムブロア・プライム" },
    'wave': 'ウェーブ{n}',
    'best': '最高{n}',
    'waveStart': 'ウェーブ{n}',
    'nextWave': 'ウェーブ{n}まで…',
    'waveCleared': 'ウェーブクリア! +{n}',
    'bossIncoming': 'ボス出現!',
    'overrun': '突破された!',
    'overrunBody': '門が破られた — 立て直して防衛線を守れ!',
    'deployHint': '離して出撃!',
    'armyFullHint': '軍が満員 — 同じティアの戦士に重ねてマージ!',
    'fever': 'フィーバー!!!',
    'rampage': '大暴れ!',
    'ultimate': 'メテオストーム',
    'multBounty': 'ボス報酬 {mult}×!',
    'upgrades': {
      'attack': '戦の角笛',
      'vitality': '生命力',
      'bounty': '報酬',
      'automation': 'インプ',
      'recruit': '新兵',
      'maxed': '最大',
      'desc': {
        'attack': '軍全体の攻撃力を上げる。',
        'vitality': '各兵士の最大体力を上げる。',
        'bounty': '敵を倒すたびに得られるコインが増える。',
        'automation': 'ユニットを自動で合成し、レベルごとに速くなる。',
        'recruit': '新しいユニットがより高いティアで登場する。'
      }
    },
    'nextChest': '次: 🎁 ウェーブ{n}',
    'newEnemyAt': 'ウェーブ{n}で新しい敵が出現!',
    'newEnemy': '新しい敵が接近中!',
    'chestWave': '戦利品チェスト! +{n}',
    'waveSetback': 'ウェーブ{n}まで後退!',
    'rally': 'ラリー!',
    'rallyBody': '広告を見て倒れた戦士を復活させよう!',
    'coinBuff': { 'offerTitle': '宝箱に {mult}× のゴールド!', 'label': 'コイン収入 {mult}×', 'duration': '{m} 分間', 'expiresIn': 'あと {n} 秒で終了' },
    'tutorial': {
      'spawn': '召喚をタップして火花を2体呼び出そう!',
      'merge': '火花同士をドラッグしてマージ!',
      'deploy': '戦士をアリーナへドラッグして出撃!',
      'fieldMerge': '同じティアのユニットをもう1体作り、戦士に重ねて回復&ランクアップ!'
    },
    'codex': {
      'title': 'ユニット図鑑',
      'names': { 't1': 'マグマの火花', 't2': '氷の渦', 't3': '岩塊の荒くれ', 't4': '氷河の守護者', 't5': '潮のしずく', 't6': '岩の巨像', 't7': '星雲の眼', 't8': '虚無の亡霊', 't9': '黄金の爪', 't10': '不死鳥の王', 't11': '黒曜の戦王', 't12': "桃色の歌鳥", 't13': "青い妖精", 't14': "星のフクロウ", 't15': "インクのしずく", 't16': "光輪のひよこ", 't17': "水晶のゴーレム", 't18': "蛾の妖精", 't19': "宇宙の水晶", 't20': "長老フクロウ", 't21': "鋼鉄の番兵", 't22': "水銀のいたずら者", 't23': "磁石の暴君", 't24': "琥珀の守り手", 't25': "砂丘のジン", 't26': "腐食のフラスコ", 't27': "茨の心臓", 't28': "珊瑚の君主", 't29': "光茸の賢者", 't30': "嵐雲の憤怒", 't31': "翡翠の神託者", 't32': "ルーンの石碑", 't33': "時の機関", 't34': "折り紙の精霊", 't35': "シャボン玉の妖精", 't36': "グリッチキューブ", 't37': "残響の鐘", 't38': "魂の灯籠", 't39': "鏡の亡霊", 't40': "紅玉の心臓", 't41': "霜火の鬼火", 't42': "至高のダイヤモンド", 't43': "プラズマダイナモ", 't44': "彗星の使者", 't45': "オーロラの熾天使", 't46': "太陽の皇帝", 't47': "願い星", 't48': "パルサーの灯台", 't49': "ダークマター", 't50': "究極の特異点", 't101': 'マグマの火花', 't102': "シンダーパピー", 't103': "マグマファイター", 't104': "溶岩の盾持ち", 't105': "炎冠の衛兵", 't106': "火葬の騎士", 't107': "業火の粉砕者", 't108': "マグマキング", 't109': "火山タイタン", 't110': "太陽の巨像", 't111': '氷の渦', 't112': "みぞれの渦", 't113': "氷片の疾風", 't114': "氷杖のスコール", 't115': "霜の番人", 't116': "吹雪の魔導士", 't117': "氷河のマント", 't118': "つららキング", 't119': "凍てつく嵐", 't120': "氷河タイタン", 't121': '岩塊の荒くれ', 't122': "小石の衛兵", 't123': "岩の拳", 't124': "盾の岩山", 't125': "柱砕き", 't126': "青銅の防壁", 't127': "苔のハンマー", 't128': "岩山の王", 't129': "山の番人", 't130': "生ける山", 't131': '潮のしずく', 't132': "貝殻スプラッシュ", 't133': "サンゴの術士", 't134': "泡の衛兵", 't135': "真珠の神秘家", 't136': "滝の賢者", 't137': "サンゴ礁の王", 't138': "真珠の嵐", 't139': "潮の君主", 't140': "大海タイタン", 't141': '黄金の爪', 't142': "ふわふわヒナ", 't143': "羽の射手", 't144': "かぶとヒヨコ", 't145': "火花の翼", 't146': "嵐の弓兵", 't147': "雷の王", 't148': "雲の鷹", 't149': "嵐の覇者", 't150': "雷鳥タイタン", 't151': "青い妖精", 't152': "ツタの芽", 't153': "いばらの槍", 't154': "水晶の翼", 't155': "双子のいばら", 't156': "枝角の森", 't157': "月の王", 't158': "葉の番人", 't159': "月明かりの守護者", 't160': "満月タイタン", 't161': "折り紙の精霊", 't162': "紙の折り目", 't163': "扇のトリックスター", 't164': "グリフ商人", 't165': "マントの召喚士", 't166': "鶴呼び", 't167': "折りの王", 't168': "紙の賢者", 't169': "千羽鶴", 't170': "折り紙タイタン", 't171': '星雲の眼', 't172': "星の殻", 't173': "オーブ砲手", 't174': "虚空の大砲", 't175': "双子ランチャー", 't176': "銀河の核", 't177': "暗黒星の王", 't178': "虚空の君主", 't179': "事象の地平線", 't180': "ブラックホールタイタン" },
      'locked': 'ティア{n}を2体マージで解放!',
      'effects': { 'none': "素早い連撃 — 速く、容赦ない。", 'burn': "攻撃がダメージを残し、効果が続く。", 'knockback': "重い一撃で敵を吹き飛ばす。", 'heal': "攻撃するたびに最も弱い味方を回復する。", 'splash': "攻撃が近くの敵すべてに炸裂する。", 'poison': "攻撃が継続ダメージを蓄積する。", 'chain': "攻撃がさらに3体の敵へ跳ぶ。", 'frost': "命中で減速させ、波動で周囲の敵をスタンさせる。", 'midas': "高いクリティカル率と毎撃ボーナスゴールド。", 'eruption': "着弾で爆発し、周囲の敵すべてを炎上させる。" },
      'abilities': {
        'none': '灼熱の火花——素早く恐れ知らず、常に先陣を切る。',
        'burn': '刺す冷気が残り、敵は攻撃後もダメージを受け続ける。',
        'knockback': '岩を投げつけ、敵を後方へ弾き飛ばす。',
        'heal': '癒しの冷気を放ち、攻撃のたびに最も弱い味方を回復。',
        'splash': '砕ける波が周囲の敵すべてを打つ。',
        'poison': '息を詰まらせる砂塵が積み重なり、継続して大ダメージ。',
        'chain': '星の炎がさらに3体の敵へ飛び移る。',
        'frost': '這い寄る恐怖が敵を遅くし、群れを縫い止める。',
        'midas': '高いクリティカル率と、攻撃ごとにボーナスゴールド。',
        'blackhole': '焼けつく渦を呼び、敵の群れを引き寄せて灰に変える。',
        'eruption': '着弾で噴火——灼熱の飛沫が周囲の敵すべてを焼く。'
      }
    },
    'mutators': {
      'goldRush': 'ゴールドラッシュ! 報酬{mult}倍',
      'frostMarch': 'フロストマーチ! 凍える攻撃',
      'horde': '大群! 敵の数2倍',
      'elite': 'エリート! チャンピオンがウェーブを率いる'
    }
  },
  'battlePass': {
    'title': '戦争キャンペーン',
    'progress': '{current} / {total}',
    'daysLeft': '残り{n}日',
    'maxed': 'キャンペーン完了',
    'xpProgress': '{current} / {total} XP',
    'howToEarn': 'XPの獲得方法',
    'perAttempt': '1プレイごと',
    'perStageFinish': '1ステージごと',
    'perKill': 'キルごと',
    'perMerge': 'マージごと',
    'perWave': 'ウェーブごと',
    'perBoss': 'ボスごと',
    'unlockHint': '{n} XPで次の報酬を解放 — 未受取の報酬は残ります。'
  },
  'dailyRewards': {
    'title': 'デイリーボーナス',
    'subtitle': '毎日ログインして連続記録を維持しよう。',
    'day': '{n}日目',
    'dayShort': 'D{n}'
  },
  'skins': {
    'title': 'ボールスキン',
    'subtitle': 'コインを使って新しい見た目を解放・装備しよう。',
    'equip': '装備',
    'equipped': '装備中',
   'locked': 'ステージ {n}', 'new': '新!', 'rarity': { 'common': 'コモン', 'rare': 'レア', 'epic': 'エピック' }, },
  'missions': {
    'title': 'デイリーミッション',
    'subtitle': '毎日目標を達成してコインを獲得しよう。',
    'claim': '受け取る',
    'done': '受取済み',
    'types': {
      'coins': '本日 {n} コインを集める',
      'tiles': '1プレイで {n} マス進む',
      'items': '本日 {n} 個のアイテムボックスを取る',
      'clears': '本日 {n} ステージをクリアする'
    }
  },
  'endless': {
    'badge': 'エンドレス',
    'toEndless': 'エンドレスモード',
    'toCampaign': 'キャンペーン',
    'best': '最高: {n}'
  },
  'boon': {
    'title': '恩恵を選ぼう',
    'names': {
      'secondChance': 'セカンドチャンス',
      'startPowerup': 'スタートダッシュ',
      'coinBoost': 'コインラッシュ'
    },
    'descriptions': {
      'secondChance': 'セカンドチャンスのシールドで次のステージを開始する。',
      'startPowerup': 'ランダムなパワーアップで次のステージを開始する。',
      'coinBoost': '次のステージ全体でコイン1.2倍。'
    }
  },
  'options': {
    'title': 'オプション',
    'general': '全般',
    'audio': 'オーディオ',
    'language': '言語',
    'difficulty': '難易度',
    'soundEffects': '効果音',
    'mute': "サウンドをオフ",
    'unmute': "サウンドをオン",
    'music': '音楽',
    'musicTrack': '音楽トラック',
    'graphics': 'グラフィック',
    'graphicsModes': {
      'auto': '自動',
      'full': 'フル',
      'reduced': '軽量'
    },
    'resetCampaign': 'キャンペーンをリセット', 'resetTitle': '最初からやり直す?', 'resetBody': 'ステージ1に戻ります。星とクリアしたステージはすべて消えます。コイン、スキン、特殊パック、実績は残ります。元に戻せません。', 'resetConfirm': 'はい、やり直す', 'resetCancel': '進行を残す', 'graphicsHints': {
      'auto': '遅い端末では自動でエフェクトを減らします。',
      'full': 'すべてのエフェクトを常に表示。',
      'reduced': '動くエフェクトを減らして、遅い端末でも滑らかに。'
    },
    'musicTracks': {
      'legions': 'メインテーマ',
      'cozy': 'コージーハーモニー',
      'battle': 'バトルテーマ'
    },
    'close': '保存して閉じる',
    'difficulties': { 'easy': 'やさしい', 'medium': 'ふつう', 'hard': 'むずかしい' },
    'difficultyHints': {
      'easy': '移動速度が遅く、反応する時間が増えます。',
      'medium': '標準のバランスの取れたペース。',
      'hard': '移動速度が速く、より正確なタイミングが必要。'
    }
  },
  'adsBlocked': {
    'title': '広告を表示できませんでした',
    'body': '報酬を獲得できるよう動画を表示しようとしましたが、お使いのブラウザの何かが広告をブロックしています。',
    'allowPrefix': '次のサイトで広告を許可してください:',
    'allowSuffix': '（またはこのゲームの広告ブロッカーを一時停止して）もう一度お試しください。',
    'gotIt': 'OK'
  },
  'saveStatus': {
    'restoredTitle': 'クラウドセーブを復元しました',
    'restoredBody': '復元ボーナスとして+{n}コイン',
    'tap': 'タップ',
    'pausedTitle': 'クラウド同期を一時停止中',
    'pausedBody': 'オフラインでプレイ中。進行状況はここに保存されます。',
    'retry': 'リトライ',
    'dismiss': '閉じる'
  },
  'loading': {
    'tooLong': '読み込みに時間がかかっていますか？広告ブロッカーを無効にして再読み込みしてください。'
  },
  'license': {
    'denied': 'アクセスが拒否されました。ライセンスを購入してください。'
  },
  // Global rank tag hung in the arena corner (RankBadge.vue). {n} / {rank} are
  // pre-formatted integers; `of` renders on its own line under the rank.
  'leaderboard': {
    'rank': '{n}位',
    'of': '/ {n}人',
    'aria': 'ランキング：{n}人中{rank}位',
    'ariaRank': 'ランキング：{rank}位'
  },
  // New-tier discovery moment (TierRevealFx.vue): the label over the unit a
  // merge just created for the first time. {n} is the tier number.
  'tierReveal': {
    'title': '新ユニット!',
    'tier': 'ティア{n}'
  },
  // ═══ Merge Legions ════════════════════════════════════════════════════════
  // One namespace per workstream (game-implementation-plan.md §6). Add keys
  // only inside your own namespace; every key must later reach all 21 locales.
  // Scene UI — shop, bench, line, HUD, recap card. Owner: scene-ui.
  'legion': {
    // Roadmap #1 (Phase B/C): HUD labels, rival banner, merge hint, row tags.
    'hud': { 'lives': 'ライフ', 'wins': '勝利 {n}/{max}' },
    'rival': { 'unknown': 'ライバル軍団', 'round': 'ラウンド {n}', 'aria': '次の相手：{name}、ラウンド {n}' },
    'hint': { 'merge': '同じ2体で1体の強いユニットに！', 'mergeRankUp': 'ユニットをマージしてランクアップ！' },
    'rows': { 'front': '前列 +20% HP', 'back': '後列 +20% 攻撃' }, 'nudge': { 'benchTitle': 'ベンチのユニットは戦わない', 'benchBody': '列にドラッグしよう！', 'emptyTitle': '列が空っぽ', 'emptyBody': 'ユニットを列にドラッグしよう！' },
    // The one word on the thumb-zone button.
    'fight': '戦う',
    'recap': {
      'win': '勝利！',
      'bossWin': 'ボス撃破！',
      'loss': '敗北',
      'draw': '引き分け'
    },
    // Screen-reader labels for the wordless controls. {name} = unit / relic
    // name, {cost}/{n}/{max} = numbers.
    'aria': {
      'offer': '{name}、価格{cost}ゴールド',
      'sold': '{name}、売却済み',
      'freeze': 'この商品を次のラウンドまで凍結',
      'unfreeze': 'この商品の凍結を解除',
      'reroll': '{cost}ゴールドで商品を入れ替え',
      'fighting': 'バトル中',
      'hearts': 'ハート{max}個中{n}個',
      'wins': '{max}勝中{n}勝',
      'gold': '{n}ゴールド',
      'traits': '発動中の特性',
      'trait': '{name}：戦列に{n}体',
      'relics': 'レリック',
      'relicEmpty': '空きレリック枠',
      'mvp': '最優秀ユニット：{n}ダメージ',
      'resumed': 'ラン再開：ハート{hearts}個、{wins}勝'
    }
  },
  // Battle theatre inside the arena — banners, speed toggle, meteor. Owner: arena.
  'legionArena': {
    // "vs" card of the battle intro; the boss tag replaces the trophy count on boss rounds.
    'vs': 'VS',
    'boss': 'ボス',
    // Screen-reader label of the trophy count on the "vs" card. {n} = trophies.
    'trophies': 'トロフィー{n}個',
    // One-word flash when the intro ends and the fight begins.
    'fight': 'ファイト！',
    // From 30 s every hit is amplified until one side falls.
    'suddenDeath': 'サドンデス',
    // Result banner — one short word under the crown / cracked shield / crossed blades.
    'victory': '勝利',
    'defeat': '敗北',
    'draw': '引き分け',
    // Speed toggle: visible label and its screen-reader label. {n} = 1 or 2.
    'speedValue': '{n}×',
    'speedAd': '動画を見る：{m}分間 2倍速',
    'speed': 'バトル速度{n}×',
    // Meteor relic button (screen reader).
    'meteor': 'メテオを放つ',
    // Screen-reader labels of the two army health bars at the top of the arena.
    'yourArmy': '自軍',
    'enemyArmy': '敵軍',
    // Screen-reader labels of the five line slots. {n} = slot number (1 = front).
    'emptySlot': '戦列スロット{n}：空き',
    'slotUnit': '戦列スロット{n}：{name}、ランク{rank}'
  },
  // Families, traits, relics, bosses: display names + one-line effects. Owner: battle.
  // Numbers in the copy mirror src/game/legion/{traits,relics}.ts — keep them in step.
  'legionData': {
    // The eight elemental families (trait chip / codex headers).
    'families': {
      'ember': '炎',
      'frost': '氷',
      'stone': '岩',
      'sky': '天空',
      'void': '虚無',
      'curio': '奇物',
      'tide': '潮',
      'wild': '野生'
    },
    // Combat role of a family (codex / unit info).
    'roles': {
      'bruiser': '闘士',
      'tank': 'タンク',
      'skirmisher': '遊撃',
      'controller': '妨害',
      'striker': '強襲',
      'healer': 'ヒーラー',
      'caster': '術師',
      'artillery': '砲撃'
    },
    // What a line trait does with 2 / 4 units of the family in the line. One short line each.
    'traits': {
      'ember': { 'l2': '全攻撃が燃焼を付与', 'l4': '燃える敵は倒れる時に爆発' },
      'frost': { 'l2': '敵は減速状態で戦闘開始', 'l4': '3秒時に氷結ノヴァが敵戦列を襲う' },
      'stone': { 'l2': '先頭ユニットが大きなシールドで開始', 'l4': '全ユニットがシールド付きで開始、近接攻撃でノックバック' },
      'sky': { 'l2': '戦列全体のクリティカル率+10%', 'l4': 'クリティカルのダメージが3倍' },
      'void': { 'l2': '開幕のブラックホールが敵を一か所に集める', 'l4': '5秒ごとに新たなブラックホール' },
      'curio': { 'l2': '2回に1回の攻撃で連鎖雷', 'l4': '連鎖がより遠くへ跳び、1体多く命中しスタン' },
      'tide': { 'l2': '後列の攻撃で最も弱い味方を回復', 'l4': '全攻撃が毒を与える' },
      'wild': { 'l2': '戦列全体のHPが徐々に回復', 'l4': '最初に倒れた野生ユニットが芽吹いて復活' }
    },
    // Relic names + one-line effects (shop card, relic strip, recap).
    'relics': {
      'meteor': { 'name': 'メテオ', 'desc': '敵に隕石を5つ降らせる。タップで最高の瞬間に落とそう。6秒で自動的に落下する。' },
      'heal': { 'name': '回復', 'desc': '味方のHPが初めて半分を切った時、戦列全体のHPを20%回復。' },
      'reviveGuard': { 'name': '復活の守り', 'desc': '最初に倒れた味方ユニットがHP20%で復活する。' },
      'shieldCrest': { 'name': '盾の紋章', 'desc': '先頭ユニットが敵の攻撃をすべて引き付け、追加シールドを持って開始する。' },
      'warcry': { 'name': '鬨の声', 'desc': '戦列が最初に攻撃した時から3秒間、与ダメージ20%アップ。' },
      'legionCall': { 'name': '軍団召喚', 'desc': '5秒時、戦列の主力属性の霊体戦士3体が参戦する。' },
      'executionersMark': { 'name': '処刑人の刻印', 'desc': '敵の最強ユニットは被ダメージ10%アップ、HP12%未満で処刑される。' },
      'soulPact': { 'name': '魂の契約', 'desc': 'ユニットに重ねると、他の最も弱いユニットがそのコピーになる。' }
    },
    // Boss names, one per MIW boss sprite (the "vs" card, the boss bar, the recap).
    'bosses': {
      'slime-tower': '貪食のグロルプ',
      'orc': 'グラムブロア・プライム',
      'fire-dragon': '灼熱のパイラクシス',
      'troll': '苔背の古老',
      'worm': 'マウジラ',
      'silver-dragon': '白銀の霜牙'
    },
    // PvE walker names (FTUE bots, boss escorts).
    'walkers': {
      'slime': 'スライム',
      'caterpillar': "クモ",
      'goblin': '俊足ゴブリン',
      'ogre': "ストーンゴーレム",
      'centaur': "オークの投げ槍兵",
      'dryad': "ゴブリンシャーマン"
    }
  },
  // Run end, garrison, leagues, codex, rewarded offers. Owner: meta.
  'legionMeta': {
    'achievementsSubtitle': '生涯マイルストーンで軍資金ゴールドを獲得。',
    'achievements': {
      'firstMerge': { 'name': '双子の魂', 'desc': '同じユニットを2体マージする。' },
      'firstWin': { 'name': '初陣', 'desc': 'ラウンドに勝利する。' },
      'firstCrown': { 'name': '戴冠', 'desc': '1回のランで10ラウンド勝利する。' },
      'wins25': { 'name': '古参兵', 'desc': '25ラウンド勝利する。' },
      'wins100': { 'name': '戦争の覇者', 'desc': '100ラウンド勝利する。' },
      'wins500': { 'name': '戦列の伝説', 'desc': '500ラウンド勝利する。' },
      'crowns5': { 'name': '五つの王冠', 'desc': '王冠を5回獲得する。' },
      'crowns25': { 'name': '王冠コレクター', 'desc': '王冠を25回獲得する。' },
      'merges100': { 'name': '鍛冶の匠', 'desc': '100回マージする。' },
      'merges500': { 'name': 'マージの達人', 'desc': '500回マージする。' },
      'discover10': { 'name': '好奇心', 'desc': '10種の形態を発見する。' },
      'discover25': { 'name': '博物学者', 'desc': '25種の形態を発見する。' },
      'discover50': { 'name': '図鑑完成', 'desc': '全50種の形態を発見する。' },
      'bossSlimeTower': { 'name': '塔崩し', 'desc': 'スライムタワーを倒す。' },
      'bossOrc': { 'name': 'オーク砕き', 'desc': 'オークを倒す。' },
      'bossFireDragon': { 'name': '竜炎鎮火', 'desc': '火竜を倒す。' },
      'bossTroll': { 'name': 'トロールの通行料', 'desc': 'トロールを倒す。' },
      'bossWorm': { 'name': 'ワーム退治', 'desc': 'ワームを倒す。' },
      'bossSilverDragon': { 'name': '銀竜殺し', 'desc': '銀竜を倒す。' },
      'trait4': { 'name': 'フルシナジー', 'desc': 'レベル4の特性でラウンドに勝利する。' },
      'trait4x10': { 'name': '調和', 'desc': 'レベル4の特性で10ラウンド勝利する。' },
      'soulPact': { 'name': '魂の絆', 'desc': '魂の契約を結ぶ。' },
      'streak3': { 'name': '連勝街道', 'desc': '3連勝する。' },
      'streak6': { 'name': '止められない', 'desc': '6連勝する。' },
      'streak10': { 'name': '完全なる王冠', 'desc': '10連勝する。' },
      'leagueSilver': { 'name': 'シルバーの矜持', 'desc': 'シルバーリーグに到達する。' },
      'leagueGold': { 'name': 'ゴールドラッシュ', 'desc': 'ゴールドリーグに到達する。' },
      'leaguePlatinum': { 'name': 'プラチナの気品', 'desc': 'プラチナリーグに到達する。' },
      'leagueDiamond': { 'name': 'ダイヤの心', 'desc': 'ダイヤモンドリーグに到達する。' },
      'leagueMaster': { 'name': '名軍師', 'desc': 'マスターリーグに到達する。' },
      'leagueGrandmaster': { 'name': 'グランドマスター', 'desc': 'グランドマスターリーグに到達する。' },
      'leagueSingularity': { 'name': '事象の地平線', 'desc': '特異点リーグに到達する。' },
      'runs10': { 'name': '歴戦の兵', 'desc': 'ランを10回終える。' },
      'garrison25': { 'name': '鉄の守備隊', 'desc': '守備隊の防衛に25回勝利する。' }
    },
    // War Campaign XP sources ({n} = tier number in `tierUp`).
    'battlePass': {
      'perWin': '勝利ごと',
      'perMerge': 'マージごと',
      'perDiscover': '新形態ごと',
      'perCrown': '王冠ごと',
      'tierUp': 'キャンペーン・ティア{n}！'
    },
    'leagues': {
      'bronze': 'ブロンズ',
      'silver': 'シルバー',
      'gold': 'ゴールド',
      'platinum': 'プラチナ',
      'diamond': 'ダイヤモンド',
      'master': 'マスター',
      'grandmaster': 'グランドマスター',
      'singularity': '特異点'
    },
    // HUD league badge tooltip. {league} = league name, {n} = trophies.
    'leagueBadge': {
      'aria': '{league}リーグ、トロフィー{n}個',
      'trophies': 'トロフィー{n}個',
      'toNext': '{league}まであと{n}',
      'top': '最上位リーグに到達'
    },
    'codex': {
      'found': '{n} / {total}形態',
      'unlockRunsOrTrophies': 'ラン{runs}回かトロフィー{n}個で加入',
      'unlockTrophies': 'トロフィー{n}個で加入',
      'rank': '形態{n}',
      'mergeHint': '{name}を2体マージして発見',
      'buyHint': 'ショップで入手',
      'tapHint': '形態をタップして名前を表示',
      'unknown': '未発見の形態'
    },
    // Fallback display names (the battle namespace `legionData` wins when present).
    'families': {
      'ember': '炎',
      'frost': '氷',
      'stone': '岩',
      'sky': '天空',
      'void': '虚無',
      'curio': '奇物',
      'tide': '潮',
      'wild': '野生'
    },
    'relics': {
      'meteor': 'メテオ',
      'heal': '回復',
      'reviveGuard': '復活の守り',
      'shieldCrest': '盾の紋章',
      'warcry': '鬨の声',
      'legionCall': '軍団召喚',
      'executionersMark': '処刑人の刻印',
      'soulPact': '魂の契約'
    },
    // Progressive-reveal features, named on the run-end unlock cards.
    'features': {
      'codex': '図鑑',
      'league': 'リーグ',
      'relics': 'レリック',
      'reroll': 'リロール',
      'sell': '売却',
      'freeze': '凍結',
      'speed': '2倍速',
      'garrison': '守備隊',
      'armory': '武器庫',
      'battlePass': '戦争キャンペーン',
      'leaderboard': 'ランキング',
      'achievements': '実績',
      'dailyRewards': 'デイリーボーナス'
    },
    'secondChance': {
      'cta': '+1ハート'
    },
    'adReroll': {
      'cta': '無料',
      'aria': '広告を見て無料でリロール'
    },
    // Run-end screen. {wins} / {rounds} / {n} / {total} are integers; {name} a family or relic.
    'runEnd': {
      'crowned': '戴冠！',
      'defeat': '軍団、陥落',
      'winsAria': '{total}勝中{n}勝',
      'summary': '{wins}勝 · {rounds}ラウンド',
      'promoted': '昇格！',
      'warChest': '軍資金',
      'double': 'ゴールド2倍',
      'newFamily': '新しい属性',
      'newRelic': '新しいレリック',
      'newFeature': '解放',
      'unlocked': '{name}を解放！',
      'unlockNow': '今すぐ{name}を解放',
      'nextUnlock': '次は：{name}',
      'next': '次のラン'
    },
    'armory': {
      'title': '武器庫',
      'lead': '軍資金を使って属性やレリックを早めに解放しよう。無料で手に入れることもできます。',
      'families': '属性',
      'freeTrophies': 'またはトロフィー{n}個で無料',
      'freeRunsOrTrophies': 'またはトロフィー{n}個か{runs}回目のラン後に無料',
      'missing': 'あと{n}',
      'buyAria': '{name}を軍資金{n}ゴールドで解放',
      'allUnlocked': 'すべての属性とレリックを解放済み！',
      'balanceAria': '軍資金：{n}ゴールド',
      'freeSoon': 'このラン終了時に無料',
      'guide': { 'unlock': '武器庫では新しいファミリーやレリックを早く解放できます。', 'pay': '支払いは戦の宝箱の財宝で行います。', 'free': 'または遊び続けよう：どのカードも無料でも解放されます。', 'earn': '実績、デイリー報酬、戦役、ランの終了、宝箱が戦の宝箱を満たします。', 'next': '次へ', 'done': 'わかった', 'aria': '武器庫ガイド' },
      'chestTitle': '宝箱',
      'chestReady': '宝箱の準備完了：+{n}',
      'chestWait': '宝箱：あと{time}'
    },
    // Garrison report. {time} = a formatted absence ("3 h 20 min"); {defended} / {won} integers.
    'garrison': {
      'title': '守備隊',
      'lead': '{time}の留守の間に…',
      'result': '軍団は{defended}回防衛し、{won}回勝利',
      'awayHours': '{h}時間{m}分',
      'awayMinutes': '{m}分',
      'double': 'ゴールド2倍'
    }
  },
  // Lessons are WORDLESS on screen; these are the screen-reader live-region
  // sentences that mirror each one. Owner: lessons.
  'legionLessons': {
    'buy': 'ショップのカードをタップすると、そのユニットをベンチに雇えます。',
    'merge': '同じユニットが2体光っています。片方をもう片方にドラッグして、より強い形態にマージしましょう。',
    'deploy': 'ベンチのユニットを、戦列の光っているスロットにドラッグしましょう。',
    'fight': '戦列の準備が整いました。「戦う」をタップしてバトルを始めましょう。',
    'arrange': '遠距離ユニットが近接ユニットの前にいます。入れ替えて、近接ユニットに攻撃を受け止めさせましょう。',
    'traitHint': 'ショップに、戦列にいる属性のユニットがもう1体あります。1体目の隣の戦列に置くと、その属性の特性が発動します。',
    'traitHint4': 'ショップに、戦列にいる属性の4体目のユニットがあります。戦列に同じ属性が4体いると特性が強化されます。',
    'traitOn': '{name}の特性が発動：{effect}。',
    'traitFx': '{name}の特性が作動中：{effect}。',
    'rank': '同じユニット2体をマージするとダイヤが1つ増えます。ダイヤが多いほど強い形態です。',
    'rankOffer': 'このカードはすでにダイヤが多い、その属性の強い形態です。',
    'rankBattle': 'ダイヤが最も多いユニットが最強です。',
    'armory': '軍資金があります。武器庫で使って、属性やレリックを早めに解放しよう。',
    'speed': '速度ボタンをタップすると、バトルを2倍速で見られます。',
    'meteor': 'メテオのチャージが完了しました。タップして、好きなタイミングで攻撃しましょう。',
    'relic': 'レリックはバトル中、戦列全体を強化します。タップしてレリック欄に加えましょう。',
    'soulPact': '魂の契約を最強のユニットにドラッグしましょう。他の最も弱いユニットがそのコピーになります。',
    'reroll': 'リロールをタップすると、ショップの商品が新しくなります。',
    'sell': 'ベンチが満杯です。ユニットをショップにドラッグすると、ゴールドで売却できます。',
    'freeze': 'カードの雪の結晶をタップすると、次のラウンドまでキープできます。',
    'hearts': 'このバトルに負けて、ハートを1つ失いました。ハートがすべてなくなるとランは終了です。',
    'heartsForgiven': '最初の敗北は大目に見てもらえます。今回はひび割れたハートが元に戻ります。',
    'crownPath': '勝つたびに、王冠への道のマスが1つ埋まります。{n}勝で王冠を獲得できます。',
    'boss': 'ポータルの先でボスが待っています。倒すとレリックを無料で獲得できます。ボスに負けてもハートは減りません。',
    'benchFull': '空きがありません。同じユニットを2体マージするか、1体売却して場所を空けましょう。'
  }
}
