import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Skull, Heart, Brain, Flame, Wheat, ScrollText, RotateCcw, Swords, Map, Sparkles } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

/**
 * 《검은 종탑 아래》 — 학습용 텍스트 로그라이크 프로토타입
 * -------------------------------------------------------
 * 핵심 구조
 * 1. 플레이어 상태: 체력, 정신력, 저주, 식량, 금화, 기억의 파편, 현재 층
 * 2. 장면 시스템: location / encounter / combat / shrine / death / ending
 * 3. 랜덤 이벤트: 던전 탐험을 누르면 사건이 무작위로 발생
 * 4. 전투 시스템: 턴제에 가까운 간단한 피해 계산
 * 5. 로그 시스템: 플레이 기록을 텍스트로 누적
 * 6. 사망/엔딩: 체력, 정신력, 저주 수치에 따라 종료
 */

const INITIAL_PLAYER = {
  hp: 30,
  maxHp: 30,
  sanity: 24,
  maxSanity: 24,
  curse: 0,
  food: 6,
  gold: 0,
  fragments: 0,
  floor: 1,
  weapon: "녹슨 단검",
  relics: [],
};

const MONSTERS = [
  {
    name: "종탑의 시체종",
    hp: 14,
    attack: [3, 6],
    rewardGold: [1, 4],
    text: "목이 꺾인 시체가 종소리를 흉내 내며 다가온다.",
  },
  {
    name: "검은 사제",
    hp: 18,
    attack: [4, 7],
    rewardGold: [3, 7],
    text: "얼굴 없는 사제가 피 묻은 향로를 흔든다.",
  },
  {
    name: "우는 갑옷",
    hp: 22,
    attack: [5, 8],
    rewardGold: [5, 10],
    text: "속이 빈 갑옷 안에서 아이의 울음소리가 새어 나온다.",
  },
];

const EVENTS = [
  {
    id: "market",
    title: "고기 시장",
    text: "지하 골목 끝에서 불 꺼진 시장이 열린다. 상인들은 사람의 얼굴을 하고 있지만, 눈동자가 없다.",
    choices: [
      {
        label: "식량을 산다 · 금화 3",
        condition: (p) => p.gold >= 3,
        effect: (p) => ({ ...p, gold: p.gold - 3, food: p.food + 3 }),
        result: "무언가의 고기를 샀다. 맛은 묻지 않는 편이 낫다.",
      },
      {
        label: "상인을 협박한다 · 정신력 -3",
        effect: (p) => ({ ...p, sanity: p.sanity - 3, food: p.food + 1, curse: p.curse + 1 }),
        result: "상인은 웃으며 식량을 내주었다. 대신 네 이름을 알고 있었다.",
      },
      {
        label: "그냥 지나간다",
        effect: (p) => p,
        result: "굶주림은 남았지만, 불길한 거래는 피했다.",
      },
    ],
  },
  {
    id: "child",
    title: "우는 아이",
    text: "무너진 성당 의자 밑에서 아이가 울고 있다. 하지만 그림자는 아이의 것이 아니다.",
    choices: [
      {
        label: "아이를 일으킨다 · 체력 -4, 기억 +1",
        effect: (p) => ({ ...p, hp: p.hp - 4, fragments: p.fragments + 1 }),
        result: "아이의 손은 차가웠다. 네 손바닥에는 오래된 이름 하나가 새겨졌다.",
      },
      {
        label: "기도문을 읽는다 · 정신력 -2, 저주 -1",
        effect: (p) => ({ ...p, sanity: p.sanity - 2, curse: Math.max(0, p.curse - 1) }),
        result: "아이는 사라졌다. 의자 밑에는 검은 재만 남았다.",
      },
      {
        label: "못 본 척한다 · 정신력 -1",
        effect: (p) => ({ ...p, sanity: p.sanity - 1 }),
        result: "울음소리는 한동안 네 뒤를 따라왔다.",
      },
    ],
  },
  {
    id: "relic",
    title: "지하 서고",
    text: "물에 잠긴 서고에서 말라붙은 양피지 한 장이 떠오른다. 글자는 아직 살아 있다.",
    choices: [
      {
        label: "금서를 읽는다 · 저주 +3, 유물 획득",
        effect: (p) => ({ ...p, curse: p.curse + 3, relics: [...p.relics, "속삭이는 양피지"] }),
        result: "글자가 눈 속으로 파고들었다. 이제 적의 약점이 조금 더 잘 보인다.",
      },
      {
        label: "찢어 불태운다 · 정신력 +3",
        effect: (p) => ({ ...p, sanity: Math.min(p.maxSanity, p.sanity + 3) }),
        result: "불꽃 속에서 누군가가 네 이름을 불렀다. 하지만 대답하지 않았다.",
      },
      {
        label: "덮어둔다",
        effect: (p) => p,
        result: "모르는 것은 때로 가장 안전한 지식이다.",
      },
    ],
  },
  {
    id: "shrine",
    title: "금 간 제단",
    text: "피로 굳은 제단 위에 오래된 잔이 놓여 있다. 잔 안의 물은 아직 따뜻하다.",
    choices: [
      {
        label: "마신다 · 체력 +8, 저주 +2",
        effect: (p) => ({ ...p, hp: Math.min(p.maxHp, p.hp + 8), curse: p.curse + 2 }),
        result: "상처는 아물었다. 대신 심장 박동 사이에 종소리가 끼어들었다.",
      },
      {
        label: "제단을 부순다 · 체력 -3, 금화 +6",
        effect: (p) => ({ ...p, hp: p.hp - 3, gold: p.gold + 6 }),
        result: "제단 아래에서 낡은 은화가 쏟아졌다. 누군가 바치는 것을 멈춘 적이 없었던 듯하다.",
      },
      {
        label: "무릎 꿇고 쉰다 · 식량 -1, 정신력 +4",
        condition: (p) => p.food > 0,
        effect: (p) => ({ ...p, food: p.food - 1, sanity: Math.min(p.maxSanity, p.sanity + 4) }),
        result: "잠깐의 침묵이 너를 다시 사람처럼 만들었다.",
      },
    ],
  },
];

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export default function BlackBelltowerPrototype() {
  const [player, setPlayer] = useState(INITIAL_PLAYER);
  const [scene, setScene] = useState({
    type: "intro",
    title: "검은 종탑 아래",
    text: "당신은 무너진 수도원의 지하에서 깨어났다. 머리 위에서는 검은 종탑이 울리고, 도시는 한 층씩 아래로 가라앉고 있다.",
  });
  const [monster, setMonster] = useState(null);
  const [log, setLog] = useState([
    "당신은 녹슨 단검 하나를 들고 깨어났다.",
    "첫 번째 종이 울렸다. 도시는 아직 완전히 죽지 않았다.",
  ]);

  const status = useMemo(() => {
    if (player.hp <= 0) return "dead";
    if (player.sanity <= 0) return "mad";
    if (player.curse >= 12) return "cursed";
    if (player.floor >= 7) return "ending";
    return "alive";
  }, [player]);

  function addLog(message) {
    setLog((prev) => [message, ...prev].slice(0, 12));
  }

  function updatePlayer(nextPlayer, message) {
    const fixed = {
      ...nextPlayer,
      hp: clamp(nextPlayer.hp, -99, nextPlayer.maxHp),
      sanity: clamp(nextPlayer.sanity, -99, nextPlayer.maxSanity),
      food: Math.max(0, nextPlayer.food),
      curse: Math.max(0, nextPlayer.curse),
    };

    setPlayer(fixed);
    if (message) addLog(message);

    if (fixed.hp <= 0) {
      setScene({
        type: "death",
        title: "죽음",
        text: "당신은 차가운 돌바닥 위에 쓰러졌다. 마지막으로 들은 것은 종소리가 아니라, 누군가 책장을 넘기는 소리였다.",
      });
    } else if (fixed.sanity <= 0) {
      setScene({
        type: "death",
        title: "광기",
        text: "당신은 더 이상 길을 걷지 않는다. 길이 당신을 걷는다. 검은 종탑은 이제 당신의 머리 안에서 울린다.",
      });
    } else if (fixed.curse >= 12) {
      setScene({
        type: "death",
        title: "타락",
        text: "저주는 더 이상 당신을 갉아먹지 않는다. 당신이 저주가 되었다. 다음 순례자는 당신을 괴물이라 부를 것이다.",
      });
    } else if (fixed.floor >= 7) {
      setScene({
        type: "ending",
        title: "종탑의 심장",
        text: "마침내 당신은 검은 종탑의 가장 낮은 방에 도착했다. 그곳에는 종이 없었다. 대신 당신의 심장이 매달려 있었다.",
      });
    }
  }

  function explore() {
    if (status !== "alive") return;

    const hungerCost = 1;
    const base = { ...player, food: player.food - hungerCost };
    let next = base;

    if (base.food < 0) {
      next = { ...base, hp: base.hp - 4, food: 0 };
      addLog("식량이 떨어졌다. 굶주림이 체력을 갉아먹는다.");
    }

    const roll = Math.random();

    if (roll < 0.4) {
      const m = pick(MONSTERS);
      const scaled = {
        ...m,
        hp: m.hp + player.floor * 2,
        maxHp: m.hp + player.floor * 2,
      };
      setMonster(scaled);
      setScene({ type: "combat", title: scaled.name, text: scaled.text });
      updatePlayer(next, `${player.floor}층의 어둠 속에서 ${scaled.name}을 만났다.`);
      return;
    }

    const event = pick(EVENTS);
    setScene({ type: "event", ...event });
    updatePlayer(next, `${player.floor}층을 탐험했다. ${event.title}에 도착했다.`);
  }

  function choose(choice) {
    if (!choice.condition || choice.condition(player)) {
      const next = choice.effect(player);
      updatePlayer(next, choice.result);
      setScene({
        type: "location",
        title: `${player.floor}층의 갈림길`,
        text: "선택의 여운이 아직 손끝에 남아 있다. 아래로 향하는 계단은 더 깊고 차갑다.",
      });
    }
  }

  function attack() {
    if (!monster || status !== "alive") return;

    const relicBonus = player.relics.includes("속삭이는 양피지") ? 2 : 0;
    const playerDamage = randInt(5, 9) + relicBonus;
    const monsterHp = monster.hp - playerDamage;

    if (monsterHp <= 0) {
      const gold = randInt(monster.rewardGold[0], monster.rewardGold[1]);
      const next = {
        ...player,
        gold: player.gold + gold,
        sanity: Math.max(0, player.sanity - 1),
      };
      setMonster(null);
      setScene({
        type: "location",
        title: "전투 이후",
        text: `${monster.name}은 무너졌다. 그러나 죽은 것들이 정말 죽는지는 알 수 없다.`,
      });
      updatePlayer(next, `${monster.name}을 쓰러뜨렸다. 금화 ${gold}개를 얻었다.`);
      return;
    }

    const monsterDamage = randInt(monster.attack[0], monster.attack[1]);
    const nextMonster = { ...monster, hp: monsterHp };
    const nextPlayer = { ...player, hp: player.hp - monsterDamage };

    setMonster(nextMonster);
    updatePlayer(nextPlayer, `${monster.name}에게 ${playerDamage} 피해를 주고, ${monsterDamage} 피해를 받았다.`);
  }

  function flee() {
    if (!monster || status !== "alive") return;
    const damage = randInt(2, 5);
    const next = { ...player, hp: player.hp - damage, sanity: player.sanity - 2 };
    setMonster(null);
    setScene({
      type: "location",
      title: "도망",
      text: "당신은 뒤돌아 뛰었다. 살아남았지만, 어둠 속에 무언가를 두고 온 기분이다.",
    });
    updatePlayer(next, `도망쳤다. 체력 ${damage}, 정신력 2를 잃었다.`);
  }

  function descend() {
    if (status !== "alive") return;
    const next = {
      ...player,
      floor: player.floor + 1,
      sanity: player.sanity - 1,
      curse: player.curse + (Math.random() < 0.35 ? 1 : 0),
    };
    setScene({
      type: "location",
      title: `${player.floor + 1}층`,
      text: "계단은 아래로 이어진다. 벽에는 오래된 기도문이 손톱으로 새겨져 있다.",
    });
    updatePlayer(next, `${player.floor + 1}층으로 내려갔다.`);
  }

  function rest() {
    if (status !== "alive" || player.food <= 0) return;
    const next = {
      ...player,
      food: player.food - 1,
      hp: Math.min(player.maxHp, player.hp + 5),
      sanity: Math.min(player.maxSanity, player.sanity + 2),
    };
    updatePlayer(next, "식량을 소비해 잠시 쉬었다. 체력과 정신력이 조금 회복되었다.");
  }

  function restart() {
    setPlayer(INITIAL_PLAYER);
    setMonster(null);
    setScene({
      type: "intro",
      title: "검은 종탑 아래",
      text: "당신은 무너진 수도원의 지하에서 다시 깨어났다. 이번에는 더 오래 버틸 수 있을까.",
    });
    setLog(["새 회차가 시작되었다.", "검은 종탑은 다시 울린다."]);
  }

  const visibleChoices = scene.choices?.filter((choice) => !choice.condition || choice.condition(player)) ?? [];

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-5">
        <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="flex items-center gap-2 text-zinc-400 text-sm">
              <Skull className="h-4 w-4" />
              Text Roguelike Prototype
            </div>
            <h1 className="mt-2 text-3xl md:text-5xl font-bold tracking-tight">검은 종탑 아래</h1>
            <p className="mt-2 text-zinc-400">저주받은 도시의 지하로 내려가는 다크판타지 텍스트 로그라이크</p>
          </div>
          <Button onClick={restart} variant="secondary" className="rounded-2xl">
            <RotateCcw className="mr-2 h-4 w-4" /> 새 회차
          </Button>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-5">
          <main className="space-y-5">
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
              <Card className="bg-zinc-900/80 border-zinc-800 rounded-3xl shadow-2xl">
                <CardContent className="p-6 md:p-8 min-h-[320px] flex flex-col justify-between gap-8">
                  <div>
                    <div className="flex items-center gap-2 text-sm text-zinc-500 mb-3">
                      <Map className="h-4 w-4" /> 현재 장면
                    </div>
                    <h2 className="text-2xl md:text-3xl font-semibold mb-4">{scene.title}</h2>
                    <p className="text-lg leading-8 text-zinc-300 whitespace-pre-line">{scene.text}</p>

                    {monster && scene.type === "combat" && (
                      <div className="mt-6 rounded-2xl bg-red-950/30 border border-red-900/50 p-4">
                        <div className="flex justify-between text-sm text-red-200 mb-2">
                          <span>{monster.name}</span>
                          <span>{monster.hp} / {monster.maxHp}</span>
                        </div>
                        <div className="h-3 bg-zinc-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-red-700"
                            style={{ width: `${Math.max(0, (monster.hp / monster.maxHp) * 100)}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-3">
                    {status === "alive" && scene.type !== "combat" && (
                      <>
                        <Button onClick={explore} className="rounded-2xl">
                          <Sparkles className="mr-2 h-4 w-4" /> 탐험한다
                        </Button>
                        <Button onClick={descend} variant="secondary" className="rounded-2xl">
                          아래층으로 내려간다
                        </Button>
                        <Button onClick={rest} disabled={player.food <= 0} variant="outline" className="rounded-2xl border-zinc-700 text-zinc-100">
                          쉰다 · 식량 1
                        </Button>
                      </>
                    )}

                    {scene.type === "event" && visibleChoices.map((choice) => (
                      <Button key={choice.label} onClick={() => choose(choice)} variant="secondary" className="rounded-2xl">
                        {choice.label}
                      </Button>
                    ))}

                    {status === "alive" && scene.type === "combat" && (
                      <>
                        <Button onClick={attack} className="rounded-2xl">
                          <Swords className="mr-2 h-4 w-4" /> 공격한다
                        </Button>
                        <Button onClick={flee} variant="outline" className="rounded-2xl border-zinc-700 text-zinc-100">
                          도망친다
                        </Button>
                      </>
                    )}

                    {status !== "alive" && (
                      <Button onClick={restart} className="rounded-2xl">
                        다시 시작한다
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            <Card className="bg-zinc-900/70 border-zinc-800 rounded-3xl">
              <CardContent className="p-5">
                <div className="flex items-center gap-2 text-zinc-400 text-sm mb-4">
                  <ScrollText className="h-4 w-4" /> 탐험 기록
                </div>
                <div className="space-y-2">
                  {log.map((entry, index) => (
                    <p key={`${entry}-${index}`} className="text-sm text-zinc-400 border-b border-zinc-800/70 pb-2 last:border-0">
                      {entry}
                    </p>
                  ))}
                </div>
              </CardContent>
            </Card>
          </main>

          <aside className="space-y-5">
            <Card className="bg-zinc-900/80 border-zinc-800 rounded-3xl">
              <CardContent className="p-5 space-y-5">
                <h3 className="text-xl font-semibold">상태</h3>
                <Stat icon={<Heart className="h-4 w-4" />} label="체력" value={player.hp} max={player.maxHp} />
                <Stat icon={<Brain className="h-4 w-4" />} label="정신력" value={player.sanity} max={player.maxSanity} />
                <Stat icon={<Flame className="h-4 w-4" />} label="저주" value={player.curse} max={12} danger />

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <Mini label="층" value={`${player.floor}층`} />
                  <Mini label="식량" value={player.food} icon={<Wheat className="h-4 w-4" />} />
                  <Mini label="금화" value={player.gold} />
                  <Mini label="기억" value={player.fragments} />
                </div>
              </CardContent>
            </Card>

            <Card className="bg-zinc-900/80 border-zinc-800 rounded-3xl">
              <CardContent className="p-5 space-y-4">
                <h3 className="text-xl font-semibold">장비와 유물</h3>
                <div className="rounded-2xl bg-zinc-950 border border-zinc-800 p-4">
                  <p className="text-sm text-zinc-500">무기</p>
                  <p className="mt-1">{player.weapon}</p>
                </div>
                <div className="rounded-2xl bg-zinc-950 border border-zinc-800 p-4">
                  <p className="text-sm text-zinc-500">유물</p>
                  {player.relics.length === 0 ? (
                    <p className="mt-1 text-zinc-500">아직 없음</p>
                  ) : (
                    <ul className="mt-1 list-disc pl-5 text-zinc-300">
                      {player.relics.map((relic) => <li key={relic}>{relic}</li>)}
                    </ul>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="bg-zinc-900/80 border-zinc-800 rounded-3xl">
              <CardContent className="p-5">
                <h3 className="text-xl font-semibold mb-3">코드 읽는 법</h3>
                <ol className="list-decimal pl-5 text-sm leading-7 text-zinc-400 space-y-1">
                  <li>INITIAL_PLAYER에서 기본 능력치를 바꾼다.</li>
                  <li>EVENTS 배열에 사건과 선택지를 추가한다.</li>
                  <li>MONSTERS 배열에 적을 추가한다.</li>
                  <li>explore 함수에서 랜덤 조우 확률을 바꾼다.</li>
                  <li>attack 함수에서 전투 공식을 수정한다.</li>
                </ol>
              </CardContent>
            </Card>
          </aside>
        </div>
      </div>
    </div>
  );
}

function Stat({ icon, label, value, max, danger = false }) {
  const percent = clamp((value / max) * 100, 0, 100);
  return (
    <div>
      <div className="flex items-center justify-between text-sm mb-2">
        <span className="flex items-center gap-2 text-zinc-400">{icon}{label}</span>
        <span>{value} / {max}</span>
      </div>
      <div className="h-3 bg-zinc-800 rounded-full overflow-hidden">
        <div
          className={danger ? "h-full bg-orange-700" : "h-full bg-zinc-300"}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

function Mini({ label, value, icon }) {
  return (
    <div className="rounded-2xl bg-zinc-950 border border-zinc-800 p-4">
      <p className="text-xs text-zinc-500 flex items-center gap-1">{icon}{label}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
    </div>
  );
}
