# Nexus Battle — Regras do Jogo & Planejamento Geral

> Documento vivo. Atualizar conforme decisões de design forem tomadas.

---

## 1. O QUE É O NEXUS BATTLE

RPG de batalha por turnos onde o jogador coleta e evolui criaturas chamadas **Nexians**, monta um esquadrão e um deck de cartas, e enfrenta oponentes em combate estratégico. Tema visual: Medieval Dark.

---

## 2. ENTIDADES PRINCIPAIS

### 2.1 Nexian
A criatura do jogador. Cada Nexian tem:

| Campo | Descrição |
|---|---|
| `name` | Nome único |
| `race` | dragon, meca, fairy, demon, elemental, beast, insectoid, mythical |
| `element` | fire, water, air, earth, ice, metal, electric, forest, light, shadow |
| `stage` | 1–4 (evolução) |
| `level` | 0+ (fora de batalha) |
| `exp` | Experiência acumulada |
| `synergy` | Acumulada fora de batalha |
| `stats` | hp, hpMax, atk, def, vel, critical, agility, resistanceElemental |
| `skills` | 4 habilidades base + 1 unique skill |
| `activeEffects` | Efeitos ativos no momento |
| `energyUniqueSkill` | 0–6 (carrega ao usar skills) |

**Skills por Stage:**
- Stage 1 → 2 skills disponíveis
- Stage 2 → 3 skills
- Stage 3 → 4 skills
- Stage 4 → 4 skills + unique skill

### 2.2 Player
| Campo | Descrição |
|---|---|
| `nexianSquad` | 1–3 Nexians ativos na batalha |
| `nexiansAcquired` | Todos os Nexians obtidos |
| `cardsAcquired` | Todas as cartas obtidas |
| `deckBattle` | Cartas equipadas para batalha (subconjunto de cardsAcquired) |
| `mana` | 0–10, ganha +1 por turno |
| `bag` | Itens para evolução |

---

## 3. REGRAS DE BATALHA (implementadas)

### 3.1 Turnos e Rounds
- **Quem começa:** comparação de `vel` dos Nexians ativos; empate = sorteio
- **Ordem:** player1 age → player2 age → fim do round (ou vice-versa)
- **Fim do round:** ambos agiram → round++ → mana +1 para ambos (cap 10) → cooldowns -1 → novo starter por vel
- **Ação por turno:** usar skill OU usar carta OU passar (1 ação consome o turno)
- **Trocar Nexian:** gasta o turno do jogador

### 3.2 Ataques e Dano
- **Fórmula base:** `atk` do atacante, modificado por element chart, efeitos ativos e dados aleatórios
- **Multiplicador elemental:** ×1.25 (vantagem) / ×0.75 (desvantagem) — reduzido pela resistência do alvo (cap 75%)
- **Impedimentos de ataque:** BLIND (-100% acurácia), FREEZE (não age), PARALYZE (não age) → turno é consumido mesmo assim

### 3.3 Synergy em Batalha
- Cada skill que causa dano gera synergy para o atacante
- Usar carta de dano gera +8 synergy (fixo)
- Cap em 100 por jogador
- **Ao atingir threshold do próximo stage → NEX EVOLUTION automático** (temporária, dura a batalha)
  - HP mantém a mesma porcentagem (ex: estava em 60% → continua em 60% do novo hpMax)
  - Stage volta ao normal após a batalha

### 3.4 Cooldowns
- Cada skill e carta tem `turnCooldown`
- Decrementam -1 ao final de cada round
- Ficam em 0 quando disponíveis (nunca negativo)
- Cartas com cooldown "all" são permanentes (uma vez usada, ativa para sempre)

### 3.5 Condição de Vitória
- Todos os Nexians do squad adversário chegam a HP ≤ 0 → derrota do adversário
- Se todos do squad do jogador chegam a HP ≤ 0 → derrota do jogador
- Empate possível (ambos morrem no mesmo turno)

---

## 4. SISTEMA DE EFEITOS

| Aspecto | Regra |
|---|---|
| Aplicação | Chance (0–100%). Se falhar, efeito não é aplicado |
| Duplicatas | Efeito com mesmo nome não é reaplicado se já ativo |
| Duração | Número de turnos ou "all" (permanente) |
| Modificadores | `percentage` (multiplica o stat) ou `fixed` (valor absoluto) |
| Cap de multiplicador | Mínimo ×0.25, máximo ×3.0 |
| HP imediato | Efeitos em HP se aplicam na hora da ativação |
| Efeitos por turno | Aplicados a cada início de turno do portador |
| Remoção automática | Ao atingir 0 turnos restantes |
| Casos especiais | "Aura Mítica" remove-se se HP ≤ 30%. "Fúria Dracônica" remove-se se HP ≥ 30% |

---

## 5. TABELA ELEMENTAL

```
fire     → vence forest, ice      | perde para water, earth
water    → vence fire, metal      | perde para forest, electric
earth    → vence electric, fire   | perde para air, ice
air      → vence earth, shadow    | perde para electric, metal
light    → vence metal, ice       | perde para shadow, forest
shadow   → vence light, electric  | perde para air, metal
electric → vence water, air       | perde para earth, shadow
forest   → vence water, light     | perde para fire, ice
metal    → vence shadow, air      | perde para water, light
ice      → vence forest, earth    | perde para fire, light
```

---

## 6. EVOLUÇÃO DE NEXIANS

### 6.1 Evolução Normal (fora de batalha)
- Requisitos por stage: level mínimo + item específico na bag
- Estágios: 1→2 (lvl 20), 2→3 (lvl 50), 3→4 (lvl 80)
- Stats são completamente substituídos pelos `newStats` do requirement

### 6.2 NEX EVOLUTION (em batalha, temporária)
- Requisito: synergy acumulada em batalha ≥ threshold do próximo stage
- Threshold por stage: 30 (→2), 70 (→3), 95 (→4)
- HP mantém porcentagem. Stats temporários até fim da batalha
- Reverte automaticamente ao terminar a batalha

---

## 7. CARTAS

### Tipos
| Tipo | Efeito |
|---|---|
| `damage` | Causa dano direto ao oponente (% do hpMax). Pode ter efeito adicional |
| `heal` | Cura o próprio Nexian (% do hpMax) |
| `equipment` | Aplica buff de stats no próprio Nexian por X turnos |
| `buff` | (previsto, ainda não usado separado) |
| `debuff` | (previsto, ainda não usado separado) |

### Cartas Corrompidas (legendárias especiais)
- Custo de mana: 0, uso único, efeito permanente
- Sempre trocam buff por nerf: ex: +50% atk / -20% hp permanentemente
- Risco-recompensa extremo

### Raridades
| Raridade | Cor |
|---|---|
| common | Ferro escuro |
| rare | Verde floresta |
| legendary | Dourado |

---

## 8. IA DO OPONENTE (estado atual)

Prioridade de ações em ordem:
1. **Curar** — se HP < 60%, usa primeira carta de cura disponível
2. **Equipar** — sempre usa primeira carta de equipamento disponível
3. **Atacar com carta** — usa primeira carta de dano disponível
4. **Skill de maior dano** — escolhe skill com maior valor `damage`
5. **Passar** — fallback se nada disponível

**Limitações conhecidas:** sem análise elemental, sem avaliação de estado do inimigo, sem priorização de cooldowns.

---

## 9. NEXIANS DISPONÍVEIS (10 no total)

| Nome | Raça | Elemento | HP | ATK | DEF | VEL |
|---|---|---|---|---|---|---|
| Ignis | Dragon | Fire | 155 | 27 | 18 | 20 |
| Storm | Dragon | Electric | 165 | 24 | 20 | 19 |
| Lykara | Beast | Forest | 152 | 21 | 20 | 16 |
| Sylphira | Fairy | Light | 147 | 22 | 14 | 22 |
| Kryon | Meca | Metal | 162 | 20 | 26 | 14 |
| Nerys | Elemental | Water | 146 | 24 | 16 | 18 |
| Varkoth | Demon | Shadow | 150 | 26 | 14 | 20 |
| Jeneryn | Mythical | Earth | 158 | 22 | 18 | 17 |
| Mentis | Insectoid | Air | 141 | 25 | 16 | 19 |
| Harold | Mythical | Light | 165 | 20 | 17 | 21 |

---

## 10. ESTADO ATUAL DO JOGO

### O que funciona ✅
- Criação de jogador com Nexian inicial e 5 cartas starter
- Sistema de batalha completo (turnos, rounds, skills, cartas, efeitos, synergy, NEX Evolution)
- IA jogável (básica)
- Histórico de batalha
- Visual Medieval Dark implementado
- Feed de eventos na área central do statsRow

### O que existe mas não faz nada ⚠️
| Botão/Tela | Status |
|---|---|
| Modo História | Mockado, sem função |
| Batalha PVP | Mockado, sem função |
| Explorar | Mockado, sem função |
| Menu: Nexians Conquistados | Sem função |
| Menu: Cards Adquiridas | Sem função |
| Menu: Inventário | Sem função |
| Menu: Conquistas | Sem função |
| Menu: Configurações | Sem função |
| EXP bar no Dashboard | Hardcoded 0% |
| Nível do jogador | Hardcoded "NÍVEL: 1" |
| Deck do oponente no TrainingBattle | Hardcoded (não varia por Nexian) |

### O que falta completamente ❌
- Sistema de progressão (XP, level up, ganhar cartas por vitória)
- Sistema de inventário real (ganhar/usar itens)
- Evolução normal de Nexians (fora de batalha)
- Loja / troca de cartas
- Modo História (missões, mapa)
- PVP
- Exploração (dungeons? missões randômicas?)
- Conquistas
- Múltiplos Nexians no squad durante batalha (trocar Nexian)
- Logout / resetar jogo

---

## 11. DECISÕES DE DESIGN A TOMAR

Antes de codar qualquer nova feature, precisamos decidir:

### 11.1 Loop de Progressão
- **O que o jogador ganha ao vencer uma batalha?** (XP? Cartas? Itens? Ouro?)
- **Como o nível sobe?** Fórmula de XP por vitória?
- **Como novas cartas são obtidas?** Loot da batalha? Loja? Drops?

### 11.2 Modo Treino vs Modo História
- O Modo Treino já existe. Deve continuar sem recompensas (treino livre)?
- O Modo História terá fases lineares ou mapa com nós?
- Cada fase tem um oponente fixo ou randômico?

### 11.3 Squad e Múltiplos Nexians
- O jogador já pode ter 1–3 Nexians no squad, mas na batalha só usa 1 de vez
- A troca de Nexian em batalha já está no código mas sem UI
- Vale implementar essa mecânica agora?

### 11.4 IA
- Melhorar IA para incluir análise elemental?
- Criar níveis de dificuldade para oponentes?

### 11.5 PVP
- Local (2 jogadores no mesmo dispositivo) ou Online (requer backend)?
- Prioridade baixa vs alta?

### 11.6 Exploração
- O que significa "Explorar"? Masmorra? Mapa mundial? Missões aleatórias?

---

## 12. PROPOSTA DE ROADMAP (rascunho)

### Fase 1 — Progressão Básica (próximo a codar)
1. **Recompensas de vitória:** XP + chance de carta nova ao vencer batalha de treino
2. **Level up no Dashboard:** barra de XP real, level sobe, stat do Nexian aumenta
3. **Menu Cartas Adquiridas:** listar cartas, ver detalhes, montar deck
4. **Menu Inventário:** listar itens, usar item para evoluir Nexian

### Fase 2 — Modo História
5. **Mapa de fases** com 10–15 batalhas lineares (oponentes fixos)
6. **Oponentes com dificuldade crescente** (mais Nexians no squad, IA melhorada)
7. **Narrativa mínima** (texto de intro por fase)

### Fase 3 — Coleção e Evolução
8. **Evolução normal de Nexians** (fora de batalha com itens)
9. **Loja / Mercador** (trocar XP ou ouro por cartas e itens)
10. **Novos Nexians** desbloqueáveis por drops de bosses

### Fase 4 — Conteúdo Avançado
11. **Exploração** (missões com tempo real ou por turnos)
12. **PVP local**
13. **Conquistas**
14. **Configurações** (som, idioma, dificuldade)

---

## 13. PERGUNTAS ABERTAS

1. O jogo terá **apenas batalhas 1v1** (um Nexian por vez) ou o squad inteiro ataca junto?
2. Qual é o **fim de jogo**? Existe uma boss final ou é infinito?
3. As cartas corrompidas devem ser mais difíceis de obter? Como?
4. O elemento `any` nas skills deve ser neutro (×1) sempre?
5. Que tipo de **sons/música** o jogo terá? (medieval orquestra, ambiente, etc.)
6. Terá **tutorial** para novos jogadores?
