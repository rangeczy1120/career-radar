// 本地演示模式（无 DeepSeek Key）的「对话改简历」规则引擎：
// 识别用户意图（换章节、改字段、增删改要点、精简、诊断、突出关键词……），
// 对超出能力范围或需要编造数据的请求如实说明并返回空补丁，不编造内容。

export const SECTION_TITLE = {
  '教育与课程': '教育背景',
  '实习与工作': '实习经历',
  '项目经历': '项目经历',
  '科研与竞赛': '项目经历',
  '比赛经历': '比赛经历',
  '校园与志愿': '校园经历',
  '技能与证书': '技能与证书',
  '其他': '其他信息',
};

const SECTION_BY_WORD = [
  ['校园经历', '校园与志愿'], ['校园活动', '校园与志愿'], ['校园', '校园与志愿'], ['学工', '校园与志愿'], ['学生工作', '校园与志愿'],
  ['比赛经历', '比赛经历'], ['比赛', '比赛经历'], ['竞赛', '比赛经历'],
  ['项目经历', '项目经历'], ['项目', '项目经历'],
  ['实习经历', '实习与工作'], ['实习', '实习与工作'],
  ['技能与证书', '技能与证书'], ['技能', '技能与证书'],
  ['其他信息', '其他'], ['教育背景', '教育与课程'], ['教育', '教育与课程'],
];

const GENERIC_BIGRAMS = new Set(['产品','经理','角色','职位','职务','标题','时间','日期','经历','条目','项目','比赛','竞赛','校园','章节','分类','要点','内容','能力','数据','分析','优化','精简','压缩','突出','强调','修改','改成','删除','新增','添加','补充','模板','字体','排版','工作','实习','技能','其他','教育','生成','简历','版本','调整','移动','不要','放大','夸大','编造','帮我','一下','可以','怎么','什么','需要','如果','以及','然后']);
const CATEGORY_TITLES = '教育背景 / 实习经历 / 项目经历 / 比赛经历 / 校园经历 / 技能与证书 / 其他信息';
const HELP = `我可以帮你：改写/精简/增删要点、修改标题/角色/时间、调整条目顺序（如「把主席挪到新媒体部上面」）、把条目换到其他章节（${CATEGORY_TITLES}）、移除不想要的条目，或诊断当前简历。`;

function cleanText(value) {
  return String(value ?? '').replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim();
}

// 没有标题的「其他」类条目（如个人形象）用可识别的称呼，方便用户按它指代
function itemLabel(item) {
  return cleanText(item?.title) || (item?.category === '其他' ? '个人形象' : '未命名条目');
}

export function mentionedItems(message, items) {
  const quoted = [...message.matchAll(/[「『"“]([^」』"”]{2,40})[」』"”]/g)].map(match => match[1]);
  const bigrams = (message.match(/[一-鿿]{2,}/g) || []).flatMap(run => {
    const list = [];
    for (let i = 0; i + 1 < run.length; i++) list.push(run.slice(i, i + 2));
    return list;
  });
  const scored = items.map(item => {
    const title = cleanText(item.title);
    const label = itemLabel(item);
    let score = 0;
    if (title && message.includes(title)) score = 3;
    else if (!title && label && message.includes(label)) score = 3;
    else if (quoted.some(q => q === title || title.includes(q))) score = 3;
    else {
      const segs = title.split(/[\s·・/／|｜—–\-—「」『』（）()]+/).map(seg => seg.trim())
        .filter(seg => seg.length >= 2 && !/^[A-Za-z0-9]{1,3}$/.test(seg));
      if (segs.some(seg => message.includes(seg))) score = 2;
      else if (segs.some(seg => quoted.some(q => seg.includes(q) || q.includes(seg)))) score = 2;
      else if (bigrams.some(bg => !GENERIC_BIGRAMS.has(bg) && [...bg].every(ch => title.includes(ch)))) score = 1;
    }
    return { item, score };
  }).filter(entry => entry.score > 0);
  if (scored.length) {
    const max = Math.max(...scored.map(entry => entry.score));
    return scored.filter(entry => entry.score === max).map(entry => entry.item);
  }
  const ordinal = message.match(/第([一二三四五1-5])(?:段|条|个|项)(?:经历|条目|项目)?/);
  if (ordinal) {
    const map = { '一': 0, '二': 1, '三': 2, '四': 3, '五': 4, '1': 0, '2': 1, '3': 2, '4': 3, '5': 4 };
    const pool = items.filter(item => item.category !== '教育与课程');
    const pick = pool[map[ordinal[1]]];
    if (pick) return [pick];
  }
  return [];
}

function compressBullet(text, limit = 60) {
  const clean = cleanText(text).replace(/^[•●▪▸◆·]\s*/, '');
  if (clean.length <= limit) return clean;
  const cut = clean.slice(0, limit);
  const end = Math.max(cut.lastIndexOf('，'), cut.lastIndexOf('、'), cut.lastIndexOf('；'), cut.lastIndexOf('。'), cut.lastIndexOf(' '));
  return (end > limit * 0.55 ? cut.slice(0, end) : cut) + '…';
}

export function mockResumeChat(data) {
  const items = Array.isArray(data.currentResume?.items) ? data.currentResume.items : [];
  const message = String(data.userMessage || '').trim();
  const overflow = Boolean(data.layoutStatus?.overflow || (data.layoutStatus?.pageCount || 1) > 1);
  const pageCount = Math.max(1, Number(data.layoutStatus?.pageCount) || (overflow ? 2 : 1));
  const jobRole = data.targetJob?.role ? `「${data.targetJob.role}」` : '目标岗位';
  if (!message) return { reply: `请告诉我你想怎么改简历。${HELP}`, patches: [] };

  // 问候 / 感谢
  if (message.length <= 16 && /^(你好|您好|hi|hello|嗨|在吗|谢谢|感谢|辛苦了|早上好|晚上好)/i.test(message)) {
    return { reply: `你好，我是哞工简历助手。${HELP}`, patches: [] };
  }

  // 1) 编造 / 夸大类请求：如实拒绝，不编造
  if (/(编造|编一个|编一段|编点|虚构|虚拟|捏造|造假|随便编|胡乱编|夸大|虚报|美化数据|数据好看|无中生有|没做过|没有的经历|加一些数字|多加.{0,3}数字|(?:把|将)?数字.{0,4}(?:改|调|写)大|帮我写段没有的)/.test(message)) {
    return {
      reply: '这个我不能做。简历只能基于你经历库里已确认的事实来修改，我不会编造没发生过的经历、奖项、职责或数字。如果你有真实的补充材料，可以先在「经历库」添加并确认，再回来生成或修改。',
      patches: [],
    };
  }

  // 2) 版式 / 模板 / 导出类：对话做不了，指引到对应区域
  const asksCompress = /(压缩|精简|缩短|瘦身|压到一页|缩到一页|精简到一页|一页内|太长了|超页|超出一页)/.test(message);
  if (!asksCompress && /(模板|字体|字号|排版|页边距|边距|页眉|页脚|颜色|配色|照片|头像|导出|下载|发送给|投递|两页|二页|2\s*页|多一页|加一页|分页)/.test(message)) {
    return {
      reply: '这部分不在「对话改简历」的能力范围内：我只能修改简历正文（标题、角色、时间、要点和章节归属）。模板、字体、页边距、颜色与导出请在右侧「WORD 模板与导出」区域操作；需要直接改文字可切到「直接编辑文字」。',
      patches: [],
    };
  }

  // 1.8) 调整条目顺序：把 A 挪到 B 上面 / 下面，或把 A 放到最前 / 最后
  {
    const relocate = message.match(/^(?:请|帮我)?(?:把|将)?\s*(.+?)\s*(?:挪|移动|移到|挪到|放|放到|调|调整|提|排)(?:到|至|成)?\s*(最前面|最后面|最前|最后|首位|末尾|第一个|最后一个)\s*[。.!！]?$/);
    const relative = message.match(/^(?:请|帮我)?(?:把|将)?\s*(.+?)\s*(?:挪|移动|移到|挪到|放|放到|调|调整|提|排)(?:到|至)?\s*(.+?)\s*(?:的)?\s*(上面|前面|之前|上方|后面|下面|之后|下方)\s*[。.!！]?$/);
    const findPhraseItem = rawPhrase => {
      const phrase = cleanText(rawPhrase).replace(/^(?:把|将|请把|帮我|简历里的|那个|这个)/, '').replace(/(?:这?一段|这一条|条目|经历|项目|部分|的)$/, '').trim();
      if (!phrase) return null;
      let best = null;
      let bestScore = 0;
      for (const item of items) {
        const title = cleanText(item.title);
        const role = cleanText(item.role);
        const tags = cleanText(item.tags);
        const label = itemLabel(item);
        let score = 0;
        if (title && (title.includes(phrase) || phrase.includes(title))) {
          const ratio = title.length ? Math.min(1, phrase.length / title.length) : 0;
          score = Math.max(score, 4 + ratio * 4);
        }
        if (role.includes(phrase) || tags.includes(phrase)) score = Math.max(score, 5);
        if (label.includes(phrase)) score = Math.max(score, 4);
        if (title.split(/[\s·・/／|｜—–\-]+/).some(seg => seg.length >= 2 && (seg.includes(phrase) || phrase.includes(seg)))) score = Math.max(score, 4);
        if (!score) {
          const chars = [...phrase].filter(ch => /[一-鿿A-Za-z0-9]/.test(ch));
          if (chars.length && chars.every(ch => (title + role + tags).includes(ch))) score = 2;
        }
        if (score > bestScore) { bestScore = score; best = item; }
      }
      return best;
    };
    if (relocate) {
      const from = findPhraseItem(relocate[1]);
      if (from) {
        const toFirst = /^(?:最前|最前面|首位|第一个)$/.test(relocate[2]);
        const sameCat = items.filter(it => it.category === from.category && it.itemIndex !== from.itemIndex);
        if (sameCat.length) {
          const ref = toFirst ? sameCat[0] : sameCat[sameCat.length - 1];
          const fromTitle = cleanText(from.title) || itemLabel(from);
          const refTitle = cleanText(ref.title) || itemLabel(ref);
          return {
            reply: `明白，将把「${fromTitle}」移到${toFirst ? '最前面' : '最后面'}（位于「${refTitle}」${toFirst ? '之前' : '之后'}）。点击下方「应用到简历」后才会写入简历并更新左侧预览（支持撤销）。`,
            patches: [{
              itemIndex: from.itemIndex ?? 0, itemId: from.id, relativeItemId: ref.id, relativeItemTitle: refTitle,
              [toFirst ? 'moveBefore' : 'moveAfter']: ref.itemIndex ?? 0,
              reason: `把「${fromTitle.slice(0, 14)}」移到${toFirst ? '最前面' : '最后面'}`,
              bullets: from.bullets || [],
            }],
          };
        }
      }
    } else if (relative) {
      const from = findPhraseItem(relative[1]);
      const ref = findPhraseItem(relative[2]);
      if (from && ref && from.itemIndex !== ref.itemIndex) {
        const after = /^(?:后面|下面|之后|下方)$/.test(relative[3]);
        const fromTitle = cleanText(from.title) || itemLabel(from);
        const refTitle = cleanText(ref.title) || itemLabel(ref);
        return {
          reply: `明白，将把「${fromTitle}」移到「${refTitle}」${after ? '之后' : '之前'}。点击下方「应用到简历」后才会写入简历并更新左侧预览（支持撤销）。`,
          patches: [{
            itemIndex: from.itemIndex ?? 0, itemId: from.id, relativeItemId: ref.id, relativeItemTitle: refTitle,
            [after ? 'moveAfter' : 'moveBefore']: ref.itemIndex ?? 0,
            reason: `把「${fromTitle.slice(0, 14)}」移到「${refTitle.slice(0, 14)}」${after ? '之后' : '之前'}`,
            bullets: from.bullets || [],
          }],
        };
      }
    }
  }

  // 删除某条要点（不删除整段经历）的识别放在要点操作里；整段移除在后面处理
  const deleteBulletMatch = message.match(/(?:删(?:除|掉|了)|去掉|移除).{0,20}第([一二三四五1-5])条要点/);

  // 4) 章节归属调整
  const asksMove = /(不要放在|不要放到|不要放|别放|不放|移出|移到|移动到|挪到|转移到|放到|归到|换到|改到|调整.{0,6}(章节|分类)|换.{0,4}章节|不属于|分类|章节)/.test(message);
  const targetWord = SECTION_BY_WORD.find(([word]) => message.includes(word));
  if (asksMove && targetWord) {
    const targetCategory = targetWord[1];
    const wantsOut = /(不要|别|移出|不属于|不是|去掉|删除)/.test(message);
    const targets = mentionedItems(message, items);
    if (!targets.length) {
      return { reply: `你想调整哪一段经历？请带上标题里的关键词，例如「把工行杯移到比赛经历」「把新媒体部移到项目经历」。`, patches: [] };
    }
    const patches = [];
    for (const item of targets) {
      const title = cleanText(item.title);
      if (wantsOut) {
        if (item.category !== targetCategory) continue;
        const next = targetCategory === '校园与志愿'
          ? (/(大赛|杯|竞赛|比赛|挑战赛)/.test(title) ? '比赛经历' : '项目经历')
          : '其他';
        if (next !== item.category) {
          patches.push({
            itemIndex: item.itemIndex ?? 0,
            category: next,
            reason: `按你的要求把「${title.slice(0, 16)}」移出${SECTION_TITLE[targetCategory] || targetCategory}，放入${SECTION_TITLE[next] || next}`,
            bullets: item.bullets || [],
          });
        }
      } else if (item.category !== targetCategory) {
        patches.push({
          itemIndex: item.itemIndex ?? 0,
          category: targetCategory,
          reason: `按你的要求把「${title.slice(0, 16)}」移到${SECTION_TITLE[targetCategory] || targetCategory}`,
          bullets: item.bullets || [],
        });
      }
    }
    if (patches.length) {
      const moves = patches.map(p => {
        const item = items.find(it => it.itemIndex === p.itemIndex);
        return `「${cleanText(item?.title).slice(0, 24)}」→ ${SECTION_TITLE[p.category] || p.category}`;
      }).join('；');
      return {
        reply: `明白，将按你的要求调整章节归属：${moves}。点击下方「应用到简历」后才会写入简历，左侧 Word 预览会同步刷新（支持一键撤销）。`,
        patches,
      };
    }
    return {
      reply: `我看了当前简历，与你的要求相关的条目目前已经在目标章节里（${SECTION_TITLE[targetCategory] || targetCategory}），没有需要调整的条目。想移动其他经历的话，请告诉我是哪一段、移到哪个章节。`,
      patches: [],
    };
  }

  // 4.2) 去掉某个章节的标题/「那一栏」但保留内容（如「去掉其他信息那一栏」）
  const wantsSectionTitleOff = targetWord
    && /(标题|大标题|表头|那一栏|这一栏|这一节|章节名|分栏|栏位|栏目|栏)/.test(message)
    && /(去掉|不要|删除|删掉|取消|隐藏|移除)/.test(message)
    && !/(内容|要点|条目|所有|全部|整段|整个)/.test(message);
  if (wantsSectionTitleOff) {
    const targetCategory = targetWord[1];
    const sectionLabel = SECTION_TITLE[targetCategory] || targetCategory;
    const targetItems = items.filter(item => item.category === targetCategory);
    if (!targetItems.length) return { reply: `当前简历里没有「${sectionLabel}」这一栏。`, patches: [] };
    if (targetItems.every(item => item.hideSectionHeading === true)) {
      return { reply: `「${sectionLabel}」这一栏的标题已经隐藏了，内容仍然保留。`, patches: [] };
    }
    return {
      reply: `好的，已隐藏「${sectionLabel}」这个章节标题，下面的内容原样保留、不再显示该标题。点击「应用到简历」同步预览。`,
      patches: [{ itemIndex: targetItems[0].itemIndex ?? 0, category: targetCategory, hideSectionHeading: true, reason: '隐藏章节标题，保留内容' }],
    };
  }

  // 4.5) 移除当前简历里的条目（经历库素材仍保留）
  const removeWords = /(取消|不要|去掉|删掉|删除|移除|拿掉|隐藏)/.test(message);
  if (removeWords && !/要点|标题|角色|职位|时间|日期|章节|分类|移到|放到|归到|换到/.test(message)) {
    const removeTargets = mentionedItems(message, items);
    if (removeTargets.length) {
      return {
        reply: `好的，建议把${removeTargets.map(it => `「${itemLabel(it)}」`).join('、')}从当前简历中移除（经历库里的素材仍会保留，需要时可以在左侧重新勾选）。点击「从简历移除」后才会生效。`,
        patches: removeTargets.map(it => ({ itemIndex: it.itemIndex ?? 0, remove: true, reason: '按你的要求从当前简历移除' })),
      };
    }
    if (targetWord && /(内容|要点|条目|所有|全部|整个|整栏|这一栏|那一栏)/.test(message)) {
      const targetCategory = targetWord[1];
      const sectionLabel = SECTION_TITLE[targetCategory] || targetCategory;
      const sectionItems = items.filter(item => item.category === targetCategory);
      if (sectionItems.length) {
        return {
          reply: `好的，已移除「${sectionLabel}」章节的全部 ${sectionItems.length} 条内容（经历库里的素材仍会保留，需要时可在左侧重新勾选）。`,
          patches: sectionItems.map(it => ({ itemIndex: it.itemIndex ?? 0, remove: true, reason: `按你的要求移除「${sectionLabel}」章节的全部内容` })),
        };
      }
    }
    if (/(删|移除|取消|去掉|拿掉)/.test(message) && /(这段|这条|这个|那个|条目|经历|项目|吧|掉)/.test(message)) {
      return { reply: '要移除哪一段？请带上标题里的关键词，例如「把个人形象取消」「删掉百校造百岛这段经历」。', patches: [] };
    }
  }

  // 5) 精简 / 压缩
  if (asksCompress) {
    const targets = mentionedItems(message, items);
    const pool = (targets.length ? targets : items).filter(item => item.category !== '教育与课程');
    const patches = [];
    for (const item of pool) {
      const bullets = (item.bullets || []).map(line => cleanText(line));
      if (!bullets.length) continue;
      const next = bullets.slice(0, 2).map(line => compressBullet(line, 45)).filter(Boolean);
      if (next.length !== bullets.length || next.some((line, i) => line !== bullets[i])) {
        patches.push({
          itemIndex: item.itemIndex ?? 0,
          reason: `精简「${cleanText(item.title).slice(0, 16)}」的要点，保留核心产出`,
          bullets: next,
        });
      }
    }
    if (patches.length) {
      return {
        reply: `${overflow ? `当前简历共 ${pageCount} 页，已超出 A4 一页。` : '当前简历已在一页 A4 内，我也按你的要求准备了进一步精简方案。'}将为 ${patches.length} 个条目压缩要点（每条保留不超过 2 条、尽量控制在 45 字内），点击「应用到简历」后才会更新预览（支持撤销）。`,
        patches,
      };
    }
    return {
      reply: `${overflow ? `当前简历共 ${pageCount} 页，` : '当前简历已在一页 A4 内，'}各条要点已经比较精简，没有可继续压缩的冗余内容。如果仍想调整，可以指定某段经历的要点。`,
      patches: [],
    };
  }

  // 6) 突出 / 强调某个关键词或能力
  const emphasize = message.match(/(?:突出|强调|体现|加强|注重|加上能力标签)[：: ]?([^，,。；;！!？?]{2,16})/);
  if (emphasize) {
    const keyword = emphasize[1].replace(/(的|方面|能力|经历|相关)$/g, '').trim().slice(0, 16);
    const targets = mentionedItems(message, items).filter(item => item.category !== '教育与课程');
    const pool = targets.length ? targets : items.filter(item => ['项目经历', '比赛经历', '科研与竞赛', '实习与工作'].includes(item.category));
    if (!keyword || !pool.length) {
      return { reply: '请告诉我要突出哪个关键词，以及针对哪段经历，例如「在工行杯里突出页面交互」。', patches: [] };
    }
    const patches = [];
    for (const item of pool) {
      const bullets = (item.bullets || []).map(line => cleanText(line).replace(/^[•●▪▸◆·]\s*/, ''));
      if (!bullets.length) continue;
      const mapped = bullets.map(line => line.includes(keyword) ? line : `${keyword}：${line}`);
      const next = [...mapped].sort((a, b) => Number(ACHIEVEMENT_LIKE.test(b)) - Number(ACHIEVEMENT_LIKE.test(a)));
      patches.push({
        itemIndex: item.itemIndex ?? 0,
        reason: `在「${cleanText(item.title).slice(0, 16)}」的要点前加上「${keyword}」能力标签`,
        bullets: next,
      });
    }
    if (patches.length) {
      return {
        reply: `好的，将在 ${patches.length} 个条目的要点前加上「${keyword}」标签，方便 HR 扫读（只调整表述结构，不改动原有事实和数字）。点击「应用到简历」后才会同步到预览。`,
        patches,
      };
    }
  }

  // 7) 字段修改：角色 / 标题 / 时间
  const targets = mentionedItems(message, items);
  const target = targets[0];
  const askWhich = { reply: '请告诉我是哪段经历，带上标题里的关键词即可，例如「把岭南学院学生会的角色改成学生会主席」。', patches: [] };
  const roleMatch = message.match(/(?:角色|职位|职务|担任)(?:改成|改为|换成|设为|写成|调整为|是|为|改|换)?[：: ]*([^。！!？?]{1,48})$/);
  if (roleMatch) {
    if (!target) return askWhich;
    const role = cleanText(roleMatch[1]).slice(0, 48);
    if (role && role !== (target.role || '')) {
      return {
        reply: `好的，建议把「${cleanText(target.title)}」的角色改为「${role}」。点击「应用到简历」后左侧预览才会同步更新（支持撤销）。`,
        patches: [{ itemIndex: target.itemIndex ?? 0, role, reason: `按你的要求把角色改为「${role}」`, bullets: target.bullets || [] }],
      };
    }
  }
  // 去掉某条目的标题（不要“个人形象”这个标题 → title 置空，要点直接列在章节下）
  const wantsTitleOff = /标题/.test(message) && /(不要|去掉|删掉|删除|取消|移除|拿掉)/.test(message)
    && !/(改成|改为|换成|设为|调整为|写成)/.test(message)
    && !/(去掉|删掉|删除|移除)[：: ]?[「『"“]?[^」』"”]{2,}/.test(message);
  if (wantsTitleOff) {
    if (!target) return askWhich;
    if (!cleanText(target.title)) {
      return { reply: `「${itemLabel(target)}」目前已经没有标题了，它的要点会直接列在${SECTION_TITLE[target.category] || '当前'}章节下。`, patches: [] };
    }
    return {
      reply: `好的，已去掉「${cleanText(target.title)}」这个标题，它的要点会直接列在${SECTION_TITLE[target.category] || '当前'}章节下。点击「应用到简历」同步预览。`,
      patches: [{ itemIndex: target.itemIndex ?? 0, title: '', reason: '按你的要求去掉该条目的标题', bullets: target.bullets || [] }],
    };
  }
  const titleRemove = message.match(/标题(?:去掉|删掉|删除|移除)[：: ]?[「『"“]?([^」』"”。！!？?]{2,40})/);
  if (titleRemove) {
    if (!target) return askWhich;
    const piece = titleRemove[1].trim();
    const nextTitle = cleanText(target.title).split(piece).join('').replace(/^[\s·・/／|｜—–\-]+|[\s·・/／|｜—–\-]+$/g, '').trim();
    if (nextTitle && nextTitle !== target.title) {
      return {
        reply: `好的，建议把「${cleanText(target.title)}」的标题去掉「${piece}」，更新为「${nextTitle}」。点击「应用到简历」后生效。`,
        patches: [{ itemIndex: target.itemIndex ?? 0, title: nextTitle, reason: `按你的要求去掉标题中的「${piece}」`, bullets: target.bullets || [] }],
      };
    }
    return { reply: `在「${cleanText(target.title)}」的标题里没有找到「${piece}」，请确认要删除的文字。`, patches: [] };
  }
  const titleSet = message.match(/标题(?:改成|改为|换成|设为|调整为|写成)[：: ]?[「『"“]?([^」』"”。！!？?]{2,60})/);
  if (titleSet) {
    if (!target) return askWhich;
    const nextTitle = cleanText(titleSet[1]).slice(0, 60);
    if (nextTitle && nextTitle !== target.title) {
      return {
        reply: `好的，建议把标题改为「${nextTitle}」。点击「应用到简历」后生效。`,
        patches: [{ itemIndex: target.itemIndex ?? 0, title: nextTitle, reason: '按你的要求修改标题', bullets: target.bullets || [] }],
      };
    }
  }
  const periodMatch = message.match(/(?:时间|日期|起止时间)(?:改成|改为|换成|设为|调整为)[：: ]?([^。！!？?]{1,48})$/);
  if (periodMatch) {
    if (!target) return askWhich;
    const period = cleanText(periodMatch[1]).slice(0, 48);
    if (period) {
      return {
        reply: `好的，建议把「${cleanText(target.title)}」的时间改为「${period}」。点击「应用到简历」后生效。`,
        patches: [{ itemIndex: target.itemIndex ?? 0, period, reason: `按你的要求把时间改为「${period}」`, bullets: target.bullets || [] }],
      };
    }
  }

  // 8) 要点增删改
  const addBullet = message.match(/(?:添加|新增|补充|加)(?:一条|一个|1条)?要点[：: ]?([^。！!？?]{4,200})$/);
  if (addBullet) {
    if (!target) return { reply: '要加到哪段经历？请带上标题里的关键词，例如「给苏雅实训营加一条要点：……」。（我会原样使用你提供的文字，不会替你编造）', patches: [] };
    const line = cleanText(addBullet[1]).replace(/^[：:]\s*/, '').slice(0, 300);
    const bullets = [...(target.bullets || []), line];
    return {
      reply: `好的，将把你提供的这条要点加入「${cleanText(target.title)}」（原样使用你的文字，未作编造）。点击「应用到简历」后才会写入简历。`,
      patches: [{ itemIndex: target.itemIndex ?? 0, reason: '按你的要求补充一条要点', bullets }],
    };
  }
  const ordinalMap = { '一': 0, '二': 1, '三': 2, '四': 3, '五': 4, '1': 0, '2': 1, '3': 2, '4': 3, '5': 4 };
  if (deleteBulletMatch) {
    if (!target) return { reply: '要删哪段经历的第几条要点？请带上经历标题里的关键词。', patches: [] };
    const idx = ordinalMap[deleteBulletMatch[1]];
    const bullets = [...(target.bullets || [])];
    if (idx >= bullets.length) return { reply: `「${cleanText(target.title)}」目前只有 ${bullets.length} 条要点，没有第 ${idx + 1} 条。`, patches: [] };
    if (bullets.length <= 1) return { reply: '删掉后这段经历就没有要点了；如果想整段去掉，请在左侧「经历素材」取消勾选它后重新生成。', patches: [] };
    bullets.splice(idx, 1);
    return {
      reply: `好的，已删除「${cleanText(target.title)}」的第 ${idx + 1} 条要点，保留其余 ${bullets.length} 条。`,
      patches: [{ itemIndex: target.itemIndex ?? 0, reason: `删除第 ${idx + 1} 条要点`, bullets }],
    };
  }
  const replaceBullet = message.match(/第([一二三四五1-5])条要点(?:改成|改为|换成|设为|调整为|写成)[：: ]?([^。！!？?]{4,300})$/);
  if (replaceBullet) {
    if (!target) return { reply: '要改哪段经历的第几条要点？请带上经历标题里的关键词。', patches: [] };
    const idx = ordinalMap[replaceBullet[1]];
    const bullets = [...(target.bullets || [])];
    if (idx >= bullets.length) return { reply: `「${cleanText(target.title)}」目前只有 ${bullets.length} 条要点，没有第 ${idx + 1} 条。`, patches: [] };
    bullets[idx] = cleanText(replaceBullet[2]).slice(0, 400);
    return {
      reply: `好的，建议把「${cleanText(target.title)}」的第 ${idx + 1} 条要点替换为你提供的内容。点击「应用到简历」后生效。`,
      patches: [{ itemIndex: target.itemIndex ?? 0, reason: `替换第 ${idx + 1} 条要点`, bullets }],
    };
  }

  // 9) 诊断 / 评估类：只基于当前内容客观说明，不编造
  if (/(诊断|评估|评价|怎么样|有什么问题|分析一下|看看哪里|哪里不好|优化建议|给点建议|建议)/.test(message)) {
    const editable = items.filter(item => item.category !== '教育与课程');
    const totalBullets = editable.reduce((sum, item) => sum + (item.bullets || []).length, 0);
    const noRole = editable.filter(item => !cleanText(item.role)).length;
    const longBullets = editable.reduce((sum, item) => sum + (item.bullets || []).filter(line => cleanText(line).length > 90).length, 0);
    const sections = [...new Set(editable.map(item => SECTION_TITLE[item.category] || item.category))];
    const lines = [
      `我按当前预览逐段核对了一下（面向${jobRole}）：`,
      `• 结构：共 ${items.length} 个条目（${sections.join('、') || '无'}），其中可编辑经历 ${editable.length} 段、要点 ${totalBullets} 条；版面${overflow ? `超出 A4 一页（共 ${pageCount} 页），建议先压缩` : '在当前一页 A4 内'}。`,
    ];
    if (noRole) lines.push(`• ${noRole} 个条目没有填写角色/分工，建议补上真实角色，HR 更容易判断你的参与度。`);
    if (longBullets) lines.push(`• 有 ${longBullets} 条要点超过 90 字，扫读成本偏高，可以让我「压缩要点」。`);
    if (!noRole && !longBullets && !overflow) lines.push('• 各段标题、角色与要点长度整体均衡，没有发现明显的结构性问题。');
    lines.push('告诉我要改哪一段（例如「突出工行杯的页面交互」「把苏雅实训营精简到 3 条要点」），我再给出可直接应用的补丁。');
    return { reply: lines.join('\n'), patches: [] };
  }

  // 10) 兜底：没听懂就请用户说具体些，不硬凑补丁
  return {
    reply: `我还没完全理解你的意思：「${message.slice(0, 40)}」。可以具体说哪段经历、要怎么改，例如「把新媒体部移到项目经历」「给工行杯突出页面交互」「精简到一页」「不要个人形象这个标题」。${HELP}`,
    patches: [],
  };
}

const GAP_KEYWORDS = [
  '数据分析', '数据', '用户研究', '用户', '内容运营', '内容', '运营', '活动策划', '活动', '策划',
  '产品设计', '产品', '交互设计', '交互', '原型', 'AIGC', 'AI', 'Excel', 'SQL', 'Python', '英语',
  '沟通', '协作', '项目管理', '项目', '投放', '增长', '社群', '新媒体', '视频', '剪辑', '设计',
  '营销', '品牌', '转化', '复盘', '商业分析', '金融', '咨询', '研究', '报告', '测试', '需求',
];

const GAP_STOP_LABEL = /^[^：:]{2,12}[：:]/;
const ACHIEVEMENT_LIKE = /(?:\d+(?:\.\d+)?\+?\s*(?:%|万|亿|元|人|名|位|条|份|次|倍|天|周|个|页|篇|场|项))|(?:获奖|奖项|一等奖|二等奖|三等奖|季军|亚军|冠军|优秀奖|入围|第\s*[1一]|TOP\s*\d|最佳)/i;

function gapKeywordsIn(text) {
  const low = String(text || '').toLowerCase();
  return GAP_KEYWORDS.filter(k => low.includes(k.toLowerCase()));
}

// 本地演示模式的「岗位要求 vs 简历差距分析」规则引擎：只做真实可执行的修改（重排要点/加能力标签），不编造素材外内容
export function mockResumeGaps(data) {
  const items = Array.isArray(data.currentResume?.items) ? data.currentResume.items : [];
  const job = data.targetJob || {};
  const jd = (Array.isArray(job.jd) ? job.jd : [])
    .map(entry => (typeof entry === 'string' ? entry : entry?.text || ''))
    .map(text => cleanText(text)).filter(Boolean);
  const suggestions = (Array.isArray(job.suggestions) ? job.suggestions : [])
    .map(text => cleanText(text)).filter(Boolean);
  const sources = (jd.length ? jd : suggestions).slice(0, 5);
  const editable = items.filter(item => cleanText(item.title) || (item.bullets || []).length);
  const gaps = [];
  const usedItems = new Set();

  if (!sources.length) {
    sources.push(cleanText(job.role || '目标岗位') + ' 核心要求');
  }

  for (const source of sources) {
    if (gaps.length >= 4) break;
    const lineKw = gapKeywordsIn(source);
    const kwText = lineKw[0] || '';
    const requirement = source.slice(0, 60) + (source.length > 60 ? '…' : '');
    // 找与该岗位要求最相关的现有条目（只认当前简历里真实出现的关键词，不臆造）
    const scoreItem = item => {
      const haystack = [item.title, item.role, ...(item.bullets || [])].map(cleanText).join(' ').toLowerCase();
      if (lineKw.length) {
        const hits = lineKw.filter(k => haystack.includes(k.toLowerCase()));
        return { score: hits.length, kw: hits[0] || '' };
      }
      const generic = ['数据', '运营', '产品', '项目', '内容', '活动', '设计', '交互', '用户', '分析', '投放', '策划']
        .filter(k => haystack.includes(k));
      return { score: generic.length ? 1 : 0, kw: generic[0] || '' };
    };
    let best = null;
    let bestScore = 0;
    let kw = '';
    for (const item of editable) {
      if (usedItems.has(item.itemIndex)) continue;
      const { score, kw: hit } = scoreItem(item);
      if (score > bestScore) { best = item; bestScore = score; kw = hit; }
    }
    if (!best || !kw) {
      gaps.push({
        id: 'gap-' + (gaps.length + 1),
        requirement,
        resumeStatus: '当前简历未体现',
        gap: `岗位要求${kwText ? `「${kwText}」` : '相关能力'}，但当前简历各条目中没有找到对应的实践表述。`,
        itemIndex: -1,
        targetTitle: '',
        suggestion: `请回顾是否在实习/项目中真实做过与${kwText ? `「${kwText}」` : '该要求'}相关的工作；若有，请先在经历库补充真实事实（具体动作、工具、产出），再重新生成简历；不要编造。`,
        reason: '缺少真实证据的岗位要求会成为筛选短板，需要用真实经历补齐。',
        patch: null,
      });
      continue;
    }
    const bullets = (best.bullets || []).map(cleanText).filter(Boolean);
    const label = kw.slice(0, 8);
    const matchIdx = bullets.findIndex(b => label && b.toLowerCase().includes(label.toLowerCase()));
    const newBullets = [...bullets];
    let actionText = '';
    if (matchIdx > 0) {
      const [hit] = newBullets.splice(matchIdx, 1);
      newBullets.unshift(GAP_STOP_LABEL.test(hit) ? hit : `${label}：${hit}`);
      actionText = `把与「${label}」最相关的要点移到第一条${GAP_STOP_LABEL.test(hit) ? '' : `，并加上「${label}：」能力标签`}`;
    } else if (matchIdx === 0) {
      if (!GAP_STOP_LABEL.test(newBullets[0])) {
        newBullets[0] = `${label}：${newBullets[0]}`;
        actionText = `在第一条要点前加上「${label}：」能力标签`;
      } else {
        const labeled = newBullets[0].match(/^([^：:]{2,12})[：:]\s*(.+)$/);
        if (labeled && labeled[1] !== label) {
          newBullets[0] = `${label}：${labeled[2]}`;
          actionText = `把第一条要点前的泛化标签「${labeled[1]}」改为岗位关键词「${label}：」`;
        }
      }
    }
    if (matchIdx >= 0 && newBullets.length > 1 && !ACHIEVEMENT_LIKE.test(newBullets[0])) {
      const achIdx = newBullets.findIndex((b, i) => i > 0 && ACHIEVEMENT_LIKE.test(b));
      if (achIdx > 0) {
        const [ach] = newBullets.splice(achIdx, 1);
        newBullets.unshift(ach);
        actionText += (actionText ? '；' : '') + '并把最有成就/数据的要点放到第一条';
      }
    }
    const changed = matchIdx >= 0 && newBullets.some((b, i) => b !== bullets[i]);
    if (changed && best.itemIndex !== undefined) {
      if (!actionText) actionText = '把最有成就/数据的要点放到第一条并突出岗位关键词';
      usedItems.add(best.itemIndex);
      gaps.push({
        id: 'gap-' + (gaps.length + 1),
        requirement,
        resumeStatus: `当前简历在「${cleanText(best.title)}」中已有相关实践。`,
        gap: `「${label}」是岗位明确要求，当前简历已有对应经历，但相关要点没有放在第一条或缺少岗位关键词标签，HR 扫读时不易第一眼看到。`,
        itemIndex: best.itemIndex,
        targetTitle: cleanText(best.title),
        suggestion: `对「${cleanText(best.title)}」：${actionText}（只调整顺序与表述，不改原有事实和数字）。`,
        reason: `突出岗位关键词「${label}」，让 HR 第一眼看到匹配证据。`,
        patch: { itemIndex: best.itemIndex, bullets: newBullets },
      });
    } else {
      gaps.push({
        id: 'gap-' + (gaps.length + 1),
        requirement,
        resumeStatus: `当前简历在「${cleanText(best.title)}」中已有相关实践。`,
        gap: `当前简历中与「${label}」相关的要点已经前置，但信息较简略。`,
        itemIndex: best.itemIndex,
        targetTitle: cleanText(best.title),
        suggestion: `若在「${cleanText(best.title)}」中还有与「${label}」相关的真实数据或细节（如规模、时长、结果），可在经历库补充事实后重新生成简历；不要编造。`,
        reason: '补充真实细节能让该要求更有说服力。',
        patch: null,
      });
    }
  }

  if (!gaps.length) {
    gaps.push({
      id: 'gap-1',
      requirement: cleanText(job.role || '目标岗位') + ' 的核心要求',
      resumeStatus: '当前简历内容与岗位要求基本对应。',
      gap: '未发现明显的结构性差距。',
      itemIndex: -1,
      targetTitle: '',
      suggestion: '保持当前结构即可；可针对具体岗位再补充 1–2 条真实量化成果。',
      reason: '进一步提升与岗位的贴合度。',
      patch: null,
    });
  }

  const applicable = gaps.filter(g => g.patch).length;
  const summary = `对照岗位要求共识别 ${gaps.length} 处差距：${applicable} 处可直接应用修改（重排现有要点并突出岗位关键词），${gaps.length - applicable} 处需要你补充真实经历或数据后再改。`;
  return { summary, gaps };
}
