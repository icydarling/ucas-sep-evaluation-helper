// ==UserScript==
// @name         国科大 SEP 教师评估预填
// @namespace    https://ucas.ac.cn/
// @version      1.6.0
// @description  连续打开教师和课程问卷，随机预填偏高评分、评语和课程底部选项
// @match        https://*.ucas.ac.cn/evaluate/*
// @match        https://*.ucas.edu.cn/evaluate/*
// @run-at       document-idle
// @sandbox      DOM
// @grant        GM_registerMenuCommand
// ==/UserScript==

(() => {
    'use strict';

    const teacherQueue = {
        key: 'ucasTeacherEvaluationPendingForm',
        listPath: /^\/evaluate\/teacher(?:\/|$)/i,
        formPath: /^\/evaluate\/evaluateTeacher(?:\/|$)/i,
        label: '教师',
    };
    const courseQueue = {
        key: 'ucasCourseEvaluationPendingForm',
        listPath: /^\/evaluate\/course(?:\/|$)/i,
        formPath: /^\/evaluate\/evaluateCourse(?:\/|$)/i,
        label: '课程',
    };
    const startLabel = /^(?:(?:开始|进行|立即|去|提交)?(?:教师|课程)?(?:评估|评价|评教)|(?:评估|评价)(?:教师|课程))$/;
    const teacherCommentBanks = [
        {
            label: '最喜欢的教学特点',
            choices: [
                ['讲解清楚', '我最喜欢老师把复杂的内容拆开讲，思路清楚，让我比较容易跟上。'],
                ['重点明确', '老师能把最重要的概念讲透，也会指出容易混淆的地方，方便我课后复习。'],
                ['举例贴切', '我喜欢老师结合具体例子讲解，例子能帮助我理解概念在实际中怎么用。'],
                ['鼓励交流', '我喜欢老师认真回应同学的提问，也愿意听不同的理解，课堂上有交流的空间。'],
                ['节奏合适', '我喜欢老师的讲课节奏。遇到难点会留出时间说明，前后的内容也衔接得比较自然。'],
            ],
        },
        {
            label: '意见和建议',
            choices: [
                ['增加案例', '如果时间允许，希望为较难的知识点多补充一个完整案例，方便对照理解。'],
                ['课末回顾', '建议每节课结束前简要回顾本节的主要概念和易错点，方便课后整理。'],
                ['补充复习资料', '希望能给出少量推荐阅读或练习，并标出哪些内容适合用于复习巩固。'],
                ['留出提问时间', '希望在较难的部分讲完后留一点提问时间，方便及时确认理解是否准确。'],
                ['暂无具体建议', '目前没有特别需要改进的地方，希望继续保持现在的教学安排。'],
            ],
        },
    ];
    const courseCommentBanks = [
        {
            label: '最喜欢的课程内容',
            choices: [
                ['内容结构清楚', '我喜欢这门课的内容安排，从基础概念逐步展开，复习时也比较容易把各部分串起来。'],
                ['例子便于理解', '我喜欢课程把抽象概念和具体例子放在一起讲，这样更容易理解知识的实际用途。'],
                ['课程节奏合适', '我最喜欢这门课的整体节奏，主要内容安排得比较紧凑，遇到难点也有时间消化。'],
                ['重视理解原理', '我喜欢课上会说明为什么要用某种思路或方法，复习时更容易理解背后的逻辑。'],
                ['重点突出', '课程的重点比较清楚，我能分辨哪些是需要掌握的内容，哪些可以课后再深入了解。'],
            ],
        },
        {
            label: '课程改进建议',
            choices: [
                ['增加案例', '整体内容安排合理，如果能再补充一两个完整案例，会更方便理解较难的知识点。'],
                ['整理每章要点', '建议在每章结束时提供简短的要点清单，方便把当章内容和前面的知识联系起来。'],
                ['补充练习', '希望给较难的部分补充少量练习，并附上解题思路，方便课后检查理解程度。'],
                ['补充延伸阅读', '希望为感兴趣的同学提供一些可选的延伸阅读，并标明适合从哪些部分开始看。'],
                ['暂无具体建议', '课程整体安排比较合适，目前没有特别需要改进的地方，希望保持现有安排。'],
            ],
        },
        {
            label: '每周学习时长',
            choices: [
                ['每周 1–2 小时', '平均每周投入约 1–2 小时用于这门课的学习。'],
                ['每周 3–4 小时', '平均每周投入约 3–4 小时用于这门课的学习。'],
                ['每周 5–6 小时', '平均每周投入约 5–6 小时用于这门课的学习。'],
                ['每周 7–8 小时', '平均每周投入约 7–8 小时用于这门课的学习。'],
                ['每周 9 小时及以上', '平均每周投入约 9 小时或更多用于这门课的学习。'],
            ],
        },
        {
            label: '课前兴趣',
            choices: [
                ['原本就感兴趣', '上课之前，我对这个学科领域已经有比较浓厚的兴趣，也希望能系统地学习。'],
                ['有一定兴趣', '选课前我对这个领域有一定兴趣，但对相关知识的了解还比较零散。'],
                ['有些好奇', '上课前对这个领域接触不多，主要是想了解它研究什么、有哪些常见问题。'],
                ['兴趣一般', '选课前对这个领域的兴趣一般，希望通过这门课建立基本认识。'],
            ],
        },
        {
            label: '课堂参与度',
            choices: [
                ['积极参与', '我在课堂上比较主动，会跟着课程思考，并在有机会时参与提问或讨论。'],
                ['认真听讲，偶尔发言', '课堂上我主要认真听讲和做记录，遇到感兴趣的话题时也会参与讨论。'],
                ['以听讲和思考为主', '我的参与主要体现在听讲和跟着问题思考，主动发言的次数相对较少。'],
                ['参与有波动', '我的课堂参与程度随内容和学习进度有所变化，有些主题上参与得更主动。'],
            ],
        },
    ];

    function pendingLinks(queue) {
        const links = new Set();
        for (const link of document.querySelectorAll('a[href]')) {
            const url = new URL(link.href, location.href);
            const label = (link.innerText || link.textContent).replace(/\s+/g, '');
            if (url.origin === location.origin && queue.formPath.test(url.pathname) &&
                startLabel.test(label) && link.getClientRects().length &&
                !link.matches('[aria-disabled="true"], .disabled')) {
                links.add(url.pathname + url.search);
            }
        }
        return links;
    }

    function fillScores(isScore = () => true) {
        const groupsByForm = new Map();
        for (const radio of document.querySelectorAll('input[type="radio"][name]')) {
            const form = radio.form || document;
            if (!groupsByForm.has(form)) groupsByForm.set(form, new Map());
            const groups = groupsByForm.get(form);
            if (!groups.has(radio.name)) groups.set(radio.name, []);
            groups.get(radio.name).push(radio);
        }

        let filled = 0;
        for (const groups of groupsByForm.values()) {
            for (const options of groups.values()) {
                if (!isScore(options[0]) || options.some(option => option.checked)) continue;
                const scale = new Set(options.map(option => option.value));
                if (scale.size !== 5 || !['1', '2', '3', '4', '5'].every(value => scale.has(value))) continue;
                const score = Math.random() < 0.8 ? '5' : '4';
                const selected = options.find(option => option.value === score);
                if (selected.matches(':disabled') || !selected.getClientRects().length) continue;
                selected.checked = true;
                notifyFieldChanged(selected);
                filled++;
            }
        }
        return filled;
    }

    function notifyFieldChanged(field) {
        field.dispatchEvent(new Event('input', { bubbles: true }));
        field.dispatchEvent(new Event('change', { bubbles: true }));
    }

    function addCommentSelectors(banks) {
        const editableFields = Array.from(document.querySelectorAll('textarea'))
            .filter(field => !field.matches(':disabled, [readonly]') && field.getClientRects().length);
        const evaluationFields = editableFields.filter(field => field.name.startsWith('item_'));
        const fields = evaluationFields.length === banks.length ? evaluationFields : editableFields;
        if (fields.length !== banks.length || fields.some(field => field.form !== fields[0].form)) return [];

        fields.forEach((field, index) => {
            const bank = banks[index];
            const label = document.createElement('label');
            label.textContent = '评语选填 ';
            Object.assign(label.style, { display: 'block', margin: '6px 0' });

            const select = document.createElement('select');
            select.setAttribute('aria-label', bank.label + '评语选项');
            Object.assign(select.style, { maxWidth: '100%', marginLeft: '6px' });
            const placeholder = document.createElement('option');
            placeholder.value = '';
            placeholder.textContent = `选择 1–${bank.choices.length}`;
            select.appendChild(placeholder);
            bank.choices.forEach(([title], number) => {
                const option = document.createElement('option');
                option.value = String(number);
                option.textContent = `${number + 1}．${title}`;
                select.appendChild(option);
            });
            select.addEventListener('change', () => {
                const choice = bank.choices[select.value];
                if (!choice) return;
                field.value = choice[1];
                notifyFieldChanged(field);
            });
            label.appendChild(select);
            field.before(label);
        });
        return fields;
    }

    function randomChoice(options) {
        return options.length ? options[Math.floor(Math.random() * options.length)] : undefined;
    }

    function selectRandomOption(options, candidates = options) {
        if (options.some(option => option.checked)) return 0;
        const available = candidates.filter(option => !option.matches(':disabled') && option.getClientRects().length);
        const selected = randomChoice(available);
        if (!selected) return 0;
        selected.checked = true;
        notifyFieldChanged(selected);
        return 1;
    }

    function fillCourseChoices() {
        const rooms = Array.from(document.querySelectorAll('input[type="radio"][name^="radio_"]'));
        const roomNames = new Set(rooms.map(option => option.name));
        let roomCount = 0;
        if (roomNames.size === 1) {
            const descriptions = rooms.map(option => {
                const labels = Array.from(option.labels || [], label => label.textContent).join(' ');
                return (labels || option.nextSibling?.textContent || '').trim();
            });
            const favorable = rooms.filter((_, index) => /教室大小合适|投影效果好/.test(descriptions[index]));
            // The five-choice layout puts the two favorable answers at A and D.
            if (!descriptions.some(Boolean) && rooms.length === 5) favorable.push(rooms[0], rooms[3]);
            roomCount = selectRandomOption(rooms, favorable);
        }

        const reasons = Array.from(document.querySelectorAll('input[type="checkbox"][name^="item_"]'));
        return roomCount + selectRandomOption(reasons);
    }

    function openNext(queue) {
        const previous = sessionStorage.getItem(queue.key);
        const pending = pendingLinks(queue);
        if (previous && pending.has(previous)) {
            sessionStorage.removeItem(queue.key);
            alert(`上一份问卷仍在待评列表中。请确认已保存，再点「开始逐项打开${queue.label}评估」。`);
            return;
        }
        const next = pending.values().next().value;
        if (!next) {
            sessionStorage.removeItem(queue.key);
            alert(`当前页没有找到待评${queue.label}的入口。若列表有分页，请切换到下一页再开始。`);
            return;
        }
        sessionStorage.setItem(queue.key, next);
        location.assign(next);
    }

    function isQueuedForm(queue) {
        return sessionStorage.getItem(queue.key) === location.pathname + location.search;
    }

    function addControls(label, onClick, queue) {
        const panelId = 'ucas-teacher-evaluation-controls';
        if (document.getElementById(panelId)) return;
        const panel = document.createElement('div');
        panel.id = panelId;
        Object.assign(panel.style, {
            position: 'fixed', right: '16px', bottom: '16px', zIndex: '2147483647',
            display: 'flex', flexWrap: 'wrap', gap: '8px', maxWidth: 'calc(100vw - 32px)',
        });

        const actions = [[label, onClick]];
        function stopWithNotice() {
            sessionStorage.removeItem(queue.key);
            alert(`已停止连续打开${queue.label}评估。`);
        }
        if (sessionStorage.getItem(queue.key)) actions.push(['停止连续打开', stopWithNotice]);
        for (const [name, run] of actions) {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = name;
            Object.assign(button.style, {
                padding: '9px 14px', border: '1px solid #174f91', borderRadius: '6px',
                backgroundColor: '#174f91', color: '#fff', cursor: 'pointer',
                font: '600 14px sans-serif',
            });
            button.addEventListener('click', run);
            panel.appendChild(button);
        }
        document.body.appendChild(panel);

        if (typeof GM_registerMenuCommand === 'function') {
            GM_registerMenuCommand(label, onClick);
            GM_registerMenuCommand('停止连续打开', stopWithNotice);
        }
    }

    function setupEvaluationForm(queue, commentBanks, { isScore, fillExtraChoices } = {}) {
        const commentFields = addCommentSelectors(commentBanks);
        const drafts = new Map();
        for (const field of commentFields) {
            field.addEventListener('input', () => drafts.delete(field));
        }
        function populate(showSummary) {
            const scores = fillScores(isScore);
            let comments = 0;
            commentFields.forEach((field, index) => {
                const previous = drafts.get(field);
                if (field.value.trim() && field.value !== previous) return;
                const alternatives = commentBanks[index].choices.filter(([, text]) => text !== previous);
                const [, text] = randomChoice(alternatives);
                field.value = text;
                notifyFieldChanged(field);
                drafts.set(field, text);
                comments++;
            });
            const countSummary = fillExtraChoices
                ? `${scores} 道评分题、${comments} 道填空题和 ${fillExtraChoices()} 道底部选择题`
                : `${scores} 道评分题和 ${comments} 道填空题`;
            if (showSummary) {
                alert(`已预填 ${countSummary}。请核对后输入验证码并保存。`);
            }
            document.getElementById('adminValidateCode')?.focus();
        }
        addControls('生成随机好评', () => populate(true), queue);
        if (isQueuedForm(queue)) populate(false);
    }

    const listQueue = [teacherQueue, courseQueue].find(queue => queue.listPath.test(location.pathname));
    if (listQueue) {
        addControls(`开始逐项打开${listQueue.label}评估`, () => {
            sessionStorage.removeItem(listQueue.key);
            openNext(listQueue);
        }, listQueue);
        if (sessionStorage.getItem(listQueue.key)) openNext(listQueue);
        window.addEventListener('pageshow', event => {
            if (event.persisted && sessionStorage.getItem(listQueue.key)) location.reload();
        });
    } else if (teacherQueue.formPath.test(location.pathname)) {
        setupEvaluationForm(teacherQueue, teacherCommentBanks);
    } else if (courseQueue.formPath.test(location.pathname)) {
        setupEvaluationForm(courseQueue, courseCommentBanks, {
            isScore: radio => radio.name.startsWith('item_') && Boolean(radio.closest('table')),
            fillExtraChoices: fillCourseChoices,
        });
    }
})();
