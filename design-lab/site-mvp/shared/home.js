/* MOOWORK 首页 · 原生滚动、行业转盘与作品集 */
(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');

    const industryLayer = document.querySelector('.industry-section');
    const industryEnv = document.querySelector('.ind-env');
    const industryCarry = document.querySelector('.ind-carry');
    const industryPrelude = document.querySelector('.ind-prelude');
    const industryLeft = document.querySelector('.industry-left');
    const industryWheelStage = document.querySelector('.industry-wheel-stage');
    const items = [...document.querySelectorAll('.industry-item')];
    const cards = [...document.querySelectorAll('.wheel-card')];
    const options = [...document.querySelectorAll('.industry-options button')];
    let currentIndustry = 0;
    const introShare = .20;
    let wheelRange = null;
    let snapTimer = 0;
    let settledIndex = 0;
    let enteringWheel = false;
    let previousY = scrollY;

    // 只在固定区间内校准落点，保留两端自然滚出和快速跨档。
    function alignIndustry(index) {
        clearTimeout(snapTimer);
        enteringWheel = false;
        const { start, end } = wheelRange;
        settledIndex = index;
        setIndustry(index);
        const y = index === 0 ? Math.ceil(start) : Math.round(start + (end - start) * index / (items.length - 1));
        previousY = y;
        if (Math.abs(scrollY - y) > 1) window.scrollTo({ top: y, behavior: 'instant' });
    }

    function nearestStop(position) {
        // 一格的三分之一即可触发，长屏幕也能用单次滚轮刻度切换。
        const step = (wheelRange.end - wheelRange.start) / (items.length - 1);
        const threshold = Math.min(1 / 3, 72 / step);
        return Math.round(position + Math.sign(position - settledIndex) * (.5 - threshold));
    }

    function settleWheel() {
        if (!wheelRange) return;
        const { start, end } = wheelRange;
        if (scrollY < start || scrollY > end) return;
        const position = (scrollY - start) / (end - start) * (items.length - 1);
        alignIndustry(enteringWheel ? 0 : nearestStop(position));
    }

    const setIndustry = index => {
        const i = Math.max(0, Math.min(items.length - 1, index));
        if (i === currentIndustry) return;
        currentIndustry = i;
        // 圆环与背景保持静止，只有照片沿圆弧平移。反向旋转保证图片始终水平。
        cards.forEach((card, j) => {
            const angle = (j - i) * 360 / cards.length;
            card.style.transform = `translate(-50%, -50%) rotate(${angle}deg) translateX(var(--wheel-radius)) rotate(${-angle}deg)`;
        });
        items.forEach((el, j) => el.classList.toggle('is-active', j === i));
        cards.forEach((el, j) => el.classList.toggle('is-active', j === i));
        options.forEach((button, j) => button.setAttribute('aria-pressed', String(i === j)));
    };

    const jumpIndustry = direction => {
        if (!wheelRange) return;
        const target = Math.max(0, Math.min(items.length - 1, currentIndustry + direction));
        alignIndustry(target);
    };

    if (industryLayer) {
        industryLayer.addEventListener('keydown', event => {
            if (!wheelRange) return;
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
            event.preventDefault();
            jumpIndustry(event.key === 'ArrowRight' ? 1 : -1);
            if (options.includes(event.target)) options[currentIndustry].focus({ preventScroll: true });
        });
    }
    options.forEach((button, i) => {
        button.addEventListener('click', () => {
            if (wheelRange) alignIndustry(i);
        });
    });
    const prev = document.querySelector('.industry-prev');
    const next = document.querySelector('.industry-next');
    if (prev) prev.addEventListener('click', () => jumpIndustry(-1));
    if (next) next.addEventListener('click', () => jumpIndustry(1));

    // 拖拽、指示条、按钮与键盘共享同一个落点。
    const workGallery = document.querySelector('#work-gallery');
    const workTrack = document.querySelector('#work-track');
    if (workGallery && workTrack) {
        const workCards = [...workTrack.querySelectorAll('.work-card')];
        const workChip = document.querySelector('#work-chip');
        const workCount = document.querySelector('#work-pagecount');
        const workPrev = document.querySelector('.work-prev');
        const workNext = document.querySelector('.work-next');
        const workDotsWrap = document.querySelector('#work-dots');
        if (workDotsWrap && workCards.length) {
            workDotsWrap.innerHTML = workCards.map((card, i) => {
                const title = card.querySelector('.work-feature-copy h3')?.textContent.trim() || `作品 ${i + 1}`;
                return `<button type="button" class="work-dot${i === 0 ? ' is-active' : ''}" data-page="${i}" role="tab" aria-label="作品 ${i + 1}：${title}" aria-selected="${i === 0}"></button>`;
            }).join('');
        }
        const workDots = [...document.querySelectorAll('.work-dot')];
        let positions = [], minX = 0, x = 0, page = -1, targetPage = 0;
        let slideFrame = 0, dragFrame = 0, pointer = null, suppressClick = false;
        const clamp = value => Math.max(minX, Math.min(0, value));
        const nearest = value => positions.reduce((best, pos, i) =>
            Math.abs(value - pos) < Math.abs(value - positions[best]) ? i : best, 0);

        // 逐帧只更新轨道位置。无障碍状态和页码只在跨过卡片中点时更新。
        function render() {
            workTrack.style.transform = `translate3d(${x}px,0,0)`;
            const current = nearest(x);
            if (page === current) return;
            page = current;
            workGallery.dataset.active = String(page);
            if (workCount) workCount.textContent = String(page + 1).padStart(2, '0') + ' / ' + String(workCards.length).padStart(2, '0');
            workDots.forEach((dot, i) => {
                dot.classList.toggle('is-active', i === page);
                dot.setAttribute('aria-selected', String(i === page));
            });
            if (workPrev) workPrev.disabled = page === 0;
            if (workNext) workNext.disabled = page === workCards.length - 1;
        }

        // 图片加载和窗口缩放可能改变间距，集中测量，拖动期间不再读布局。
        function measureGallery() {
            const width = workGallery.clientWidth;
            minX = Math.min(0, width - workTrack.scrollWidth);
            positions = workCards.map(card => clamp((width - card.offsetWidth) / 2 - card.offsetLeft));
            cancelAnimationFrame(slideFrame);
            x = positions[targetPage];
            render();
        }
        measureGallery();
        if ('ResizeObserver' in window) {
            const sizes = new ResizeObserver(measureGallery);
            sizes.observe(workGallery);
            sizes.observe(workTrack);
        } else {
            addEventListener('resize', measureGallery);
        }

        function goToPage(index, speed = 0) {
            cancelAnimationFrame(slideFrame);
            targetPage = Math.max(0, Math.min(positions.length - 1, index));
            const from = x, distance = positions[targetPage] - from;
            if (reduce.matches || Math.abs(distance) < 1) {
                x = positions[targetPage];
                render();
                return;
            }
            // 按实际耗时减速，松手时保留顺向初速度，落点精确吸附。
            const duration = Math.min(380, 190 + Math.abs(distance) * .19);
            const slope = speed ? Math.max(0, Math.min(3, speed * duration / distance)) : 2.4;
            const start = performance.now();
            function tick(now) {
                const t = Math.max(0, Math.min(1, (now - start) / duration));
                const ease = t * t * (3 - 2 * t) + slope * t * (1 - t) ** 2;
                x = from + distance * ease;
                render();
                if (t < 1) slideFrame = requestAnimationFrame(tick);
            }
            slideFrame = requestAnimationFrame(tick);
        }

        function placeChip(event) {
            if (!workChip || event.pointerType !== 'mouse') return;
            if (!pointer?.dragging && event.target.closest('.work-feature-copy')) {
                workChip.classList.remove('visible');
                return;
            }
            workChip.style.translate = `${event.clientX}px ${event.clientY}px`;
            if (!workChip.classList.contains('visible')) workChip.classList.add('visible');
        }
        workGallery.addEventListener('dragstart', event => event.preventDefault());
        workGallery.addEventListener('pointerenter', placeChip);
        workGallery.addEventListener('pointerleave', () => {
            if (!pointer?.dragging) workChip?.classList.remove('visible');
        });
        workGallery.addEventListener('pointerdown', event => {
            if (event.button !== 0 || !event.isPrimary) return;
            suppressClick = false;
            cancelAnimationFrame(slideFrame);
            pointer = {
                id: event.pointerId, from: x, start: event.clientX, last: event.clientX,
                time: event.timeStamp, velocity: 0, dragging: false
            };
        });
        workGallery.addEventListener('pointermove', event => {
            placeChip(event);
            if (event.pointerId !== pointer?.id) return;
            const dx = event.clientX - pointer.start;
            if (!pointer.dragging) {
                if (Math.abs(dx) < 5) return;
                pointer.dragging = true;
                workGallery.setPointerCapture(event.pointerId);
                workGallery.classList.add('dragging');
                if (workChip) workChip.textContent = '拖动中';
            }
            const dt = Math.max(1, event.timeStamp - pointer.time);
            pointer.velocity = (event.clientX - pointer.last) / dt;
            pointer.time = event.timeStamp;
            pointer.last = event.clientX;
            x = clamp(pointer.from + dx);
            if (!dragFrame) dragFrame = requestAnimationFrame(() => {
                dragFrame = 0;
                render();
            });
        });

        function release(event) {
            if (event.pointerId !== pointer?.id) return;
            const gesture = pointer;
            pointer = null;
            if (!gesture.dragging) {
                goToPage(targetPage);
                return;
            }
            cancelAnimationFrame(dragFrame);
            dragFrame = 0;
            suppressClick = true;
            workGallery.classList.remove('dragging');
            if (workChip) workChip.textContent = '按住拖拽';
            if (!workGallery.matches(':hover')) workChip?.classList.remove('visible');
            const speed = event.type === 'pointerup' && event.timeStamp - gesture.time < 85 ? gesture.velocity : 0;
            const origin = nearest(gesture.from);
            let destination = nearest(x + Math.max(-4, Math.min(4, speed)) * 160);
            if (destination === origin && Math.abs(speed) > .45 && Math.abs(gesture.start - gesture.last) > 20) {
                destination = origin - Math.sign(speed);
            }
            goToPage(destination, speed);
        }
        addEventListener('pointerup', release);
        addEventListener('pointercancel', release);
        workGallery.addEventListener('lostpointercapture', release);
        workGallery.addEventListener('click', event => {
            if (suppressClick && event.detail) {
                event.preventDefault();
                event.stopPropagation();
                suppressClick = false;
            }
        }, true);
        workGallery.addEventListener('keydown', event => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
            event.preventDefault();
            goToPage(targetPage + (event.key === 'ArrowRight' ? 1 : -1));
        });
        workPrev?.addEventListener('click', () => goToPage(targetPage - 1));
        workNext?.addEventListener('click', () => goToPage(targetPage + 1));
        workDots.forEach(dot => dot.addEventListener('click', () => goToPage(Number(dot.dataset.page))));
        workGallery.addEventListener('focusin', event => {
            const card = event.target.closest('.work-card');
            if (card && event.target.matches(':focus-visible')) goToPage(workCards.indexOf(card));
        });
    }

    // 只处理展示层。使用浏览器原生滚动，所有转场都能在任意位置暂停或倒放。
    const desktop = matchMedia('(min-width: 901px) and (min-height: 600px) and (prefers-reduced-motion: no-preference)');
    const select = selector => document.querySelector(selector);
    const hero = select('.hero'), bridge = select('.photo-bridge'), final = select('.final-cta');
    const main = select('.hero-main'), mark = select('.hero-wordmark'), collage = select('.hero-collage');
    const statement = select('.hero-statement'), top = select('.hero-top'), foot = select('.hero-foot');
    const panel = select('.hero-next'), copy = select('.hero-next-copy');
    const library = select('.bridge-bg img'), bridgeText = select('.bridge-inner'), wash = select('.bridge-exit');
    const road = select('.final-bg img');
    const limit = n => Math.max(0, Math.min(1, n));
    const range = (p, a, b) => limit((p - a) / (b - a));
    const smooth = t => t * t * (3 - 2 * t);
    const move = (el, y, scale = 1) => {
        el.style.transform = `translate3d(0,${y}%,0) scale(${scale})`;
    };
    function showHero(p) {
        const fade = 1 - smooth(range(p, 0, .38));
        const lift = p * .72 + smooth(p) * .28;
        move(mark, -3 * p, 1 + .23 * p);
        move(main, -19 * p);
        move(collage, -6 * p);
        top.style.opacity = statement.style.opacity = fade;
        statement.style.visibility = fade ? 'visible' : 'hidden';
        foot.style.opacity = 1 - range(p, 0, .12);
        move(panel, 100 * (1 - lift));
        const reveal = smooth(range(p, .3, .83));
        copy.style.opacity = reveal;
        move(copy, (1 - reveal) * 12);
    }

    function showIntro(p) {
        const content = smooth(range(p, .22, 1));
        industryEnv.style.opacity = 1 - p;
        industryCarry.style.opacity = 1 - smooth(p);
        move(industryCarry, 0, 1 - .08 * p);
        industryPrelude.style.opacity = 1 - smooth(range(p, 0, .53));
        industryLeft.style.opacity = industryWheelStage.style.opacity = content;
        industryLeft.style.visibility = content ? 'visible' : 'hidden';
        const hidden = content === 0;
        if (industryLeft.inert !== hidden) industryLeft.inert = hidden;
        move(industryLeft, -50 + (1 - content) * 3);
        move(industryWheelStage, 0, .96 + content * .04);
    }

    function showWheel(p) {
        clearTimeout(snapTimer);
        const position = p * (items.length - 1);
        if (p === 0 || p === 1) {
            enteringWheel = false;
            settledIndex = position;
            setIndustry(position);
            return;
        }
        // 进入时的惯性只用于定位第一张。停稳后才按档切换，整段滚出不回拉。
        if (previousY < wheelRange.start - 2) enteringWheel = true;
        setIndustry(enteringWheel ? 0 : nearestStop(position));
        snapTimer = setTimeout(settleWheel, 130);
    }

    function showBridge(p) {
        const fade = smooth(range(p, .57, .82));
        move(library, (p - .5) * 7, 1.12 - .04 * p);
        wash.style.opacity = fade;
        bridgeText.style.opacity = 1 - fade;
        move(bridgeText, -50 - 12 * fade);
    }

    // 仅在尺寸变化时读取区块边界。每帧只更新进度改变的区块。
    const scenes = [
        [hero, showHero, 'sticky'],
        [industryLayer, showIntro, 'intro'],
        [industryLayer, showWheel, 'wheel'],
        [bridge, showBridge],
        [final, p => move(road, 2 * p, 1.02 + .06 * p)]
    ];
    let ranges = [], scrollFrame = 0;
    function paint() {
        scrollFrame = 0;
        const y = scrollY;
        for (const scene of ranges) {
            const progress = range(y, scene.start, scene.end);
            if (progress === scene.last) continue;
            scene.last = progress;
            scene.draw(progress);
        }
        previousY = y;
    }
    function requestPaint() {
        if (!scrollFrame) scrollFrame = requestAnimationFrame(paint);
    }
    function measureScenes() {
        if (!desktop.matches) return;
        const stickyHeight = select('.hero-inner').offsetHeight;
        const y = scrollY;
        ranges = scenes.map(([element, draw, mode]) => {
            const rect = element.getBoundingClientRect();
            let start = rect.top + y - innerHeight;
            let end = rect.bottom + y;
            if (mode) {
                start += stickyHeight;
                end -= innerHeight;
                if (mode === 'intro') end = start + (end - start) * introShare;
                if (mode === 'wheel') {
                    start += (end - start) * introShare;
                    wheelRange = { start, end };
                }
            }
            return { start, end, draw };
        });
        cancelAnimationFrame(scrollFrame);
        paint();
    }
    const observer = 'ResizeObserver' in window ? new ResizeObserver(measureScenes) : null;
    function setupMotion() {
        document.body.classList.toggle('motion-ready', desktop.matches);
        if (desktop.matches) {
            measureScenes();
            observer?.observe(document.body);
            addEventListener('scroll', requestPaint, { passive: true });
            addEventListener('resize', measureScenes);
            addEventListener('pageshow', measureScenes);
            return;
        }
        observer?.disconnect();
        removeEventListener('scroll', requestPaint);
        removeEventListener('resize', measureScenes);
        removeEventListener('pageshow', measureScenes);
        cancelAnimationFrame(scrollFrame);
        scrollFrame = 0;
        wheelRange = null;
        enteringWheel = false;
        // 窗口缩窄或切换“减少动态效果”时恢复静态排版。
        for (const el of [main, mark, collage, top, statement, foot, panel, copy, industryEnv,
            industryCarry, industryPrelude, industryLeft, industryWheelStage, library, wash, bridgeText, road]) {
            for (const key of ['transform', 'opacity', 'visibility']) el.style.removeProperty(key);
        }
        industryLeft.inert = false;
        clearTimeout(snapTimer);
    }
    desktop.addEventListener('change', setupMotion);
    setupMotion();

    // 标题可见后只揭示一次，避免来回滚动时反复隐藏文字。
    if (!reduce.matches && 'IntersectionObserver' in window) {
        const titles = new IntersectionObserver(entries => {
            for (const entry of entries) {
                if (!entry.isIntersecting) continue;
                entry.target.classList.replace('awaiting', 'arrived');
                titles.unobserve(entry.target);
            }
        }, { threshold: .12 });
        for (const title of [select('.bridge-inner h2'), select('.final-title')]) {
            title.classList.add('awaiting');
            titles.observe(title);
        }
    }
})();
