document.addEventListener('DOMContentLoaded', () => {
    // UI Elements
    const exprDisplay = document.getElementById('expression-display');
    const resDisplay = document.getElementById('result-display');
    const angleModeBtn = document.getElementById('angle-mode-btn');
    const historyToggleBtn = document.getElementById('history-toggle-btn');
    const historyCloseBtn = document.getElementById('history-close-btn');
    const historyPanel = document.getElementById('history-panel');
    const appContainer = document.querySelector('.app-container');
    const historyList = document.getElementById('history-list');
    const clearHistoryBtn = document.getElementById('clear-history-btn');
    const buttons = document.querySelectorAll('.btn');

    // State
    let currentExpr = '';
    let isDegMode = true;
    let history = JSON.parse(localStorage.getItem('calcHistory')) || [];

    // Initialize
    updateDisplay();
    renderHistory();

    // Toggle Angle Mode
    angleModeBtn.addEventListener('click', () => {
        isDegMode = !isDegMode;
        angleModeBtn.textContent = isDegMode ? 'DEG' : 'RAD';
        if (currentExpr && !isError(resDisplay.textContent)) {
            evaluateExpression();
        }
    });

    // Toggle History Panel
    historyToggleBtn.addEventListener('click', () => {
        appContainer.classList.add('show-history');
    });

    historyCloseBtn.addEventListener('click', () => {
        appContainer.classList.remove('show-history');
    });

    clearHistoryBtn.addEventListener('click', () => {
        history = [];
        saveHistory();
        renderHistory();
    });

    // Button Clicks
    buttons.forEach(btn => {
        btn.addEventListener('click', () => {
            handleAction(btn.dataset.action);
        });
    });

    // Keyboard Mapping
    document.addEventListener('keydown', (e) => {
        const keyMap = {
            'Enter': '=',
            '=': '=',
            'Escape': 'C',
            'Backspace': 'DEL',
            'Delete': 'CE',
            '+': '+',
            '-': '-',
            '*': '*',
            '/': '/',
            '%': '%',
            '^': 'pow',
            '(': '(',
            ')': ')',
            '.': '.',
            '!': 'fact'
        };

        if (e.key >= '0' && e.key <= '9') {
            handleAction(e.key);
        } else if (keyMap[e.key]) {
            e.preventDefault(); // Prevent default browser actions for these keys
            handleAction(keyMap[e.key]);
        }
    });

    // Core Action Handler
    function handleAction(action) {
        // Clear result display if it's an error
        if (isError(resDisplay.textContent)) {
            resDisplay.textContent = '0';
        }

        switch(action) {
            case 'C':
                currentExpr = '';
                resDisplay.textContent = '0';
                break;
            case 'DEL':
                currentExpr = currentExpr.slice(0, -1);
                break;
            case '=':
                evaluateAndSave();
                return; // skip auto-eval to prevent double execution
            case 'sin':
            case 'cos':
            case 'tan':
            case 'log':
            case 'ln':
            case 'sqrt':
                currentExpr += `${action}(`;
                break;
            case 'pow':
                currentExpr += '^';
                break;
            case 'fact':
                currentExpr += '!';
                break;
            case 'pi':
                currentExpr += 'pi';
                break;
            case 'e':
                currentExpr += 'e';
                break;
            default:
                // Numbers, operators, parentheses
                currentExpr += action;
        }

        updateDisplay();
        
        // Auto-evaluate partial valid expressions (optional, but good for UX)
        // Only evaluate if last char is a number or closing paren
        const lastChar = currentExpr.slice(-1);
        if (/[0-9\)!pe]/.test(lastChar)) {
            evaluateExpression(false);
        }
    }

    // Formatting for display (replace operators with symbols)
    function formatExpression(expr) {
        if (!expr) return '';
        return expr.replace(/\*/g, '×').replace(/\//g, '÷').replace(/\-/g, '−');
    }

    function isError(text) {
        return text === 'Error' || text === 'NaN' || text === 'Infinity';
    }

    function updateDisplay() {
        exprDisplay.textContent = formatExpression(currentExpr);
        // Scroll to end
        exprDisplay.scrollLeft = exprDisplay.scrollWidth;
    }

    // Scope for Math.js to handle custom functions and DEG/RAD
    function getScope() {
        return {
            sin: (x) => isDegMode ? math.sin(math.unit(x, 'deg')) : math.sin(x),
            cos: (x) => isDegMode ? math.cos(math.unit(x, 'deg')) : math.cos(x),
            tan: (x) => isDegMode ? math.tan(math.unit(x, 'deg')) : math.tan(x),
            ln: math.log,
            log: math.log10,
            pi: math.pi,
            e: math.e
        };
    }

    function evaluateExpression(final = false) {
        if (!currentExpr) {
            resDisplay.textContent = '0';
            return;
        }

        try {
            // Check for balanced parentheses roughly
            const openP = (currentExpr.match(/\(/g) || []).length;
            const closeP = (currentExpr.match(/\)/g) || []).length;
            
            let evalStr = currentExpr;
            // Auto close parentheses for evaluation
            if (openP > closeP) {
                evalStr += ')'.repeat(openP - closeP);
            }

            // Using math.js to evaluate safely and cleanly
            const result = math.evaluate(evalStr, getScope());
            
            // Format result (fix floating point issues and format large numbers)
            const formattedResult = math.format(result, { precision: 14 });
            
            resDisplay.textContent = formattedResult;
            
            // Scroll result
            resDisplay.scrollLeft = resDisplay.scrollWidth;

            if (final) {
                addToHistory(evalStr, formattedResult);
                currentExpr = formattedResult; // Set expression to result for chained ops
                updateDisplay();
            }
        } catch (err) {
            if (final) {
                resDisplay.textContent = 'Error';
            }
        }
    }

    function evaluateAndSave() {
        evaluateExpression(true);
    }

    // History Functions
    function addToHistory(expr, res) {
        // Prevent adding identical consecutive operations
        if (history.length > 0 && history[0].expr === expr) return;
        
        history.unshift({ expr: formatExpression(expr), res });
        if (history.length > 20) history.pop(); // Keep last 20
        
        saveHistory();
        renderHistory();
    }

    function saveHistory() {
        localStorage.setItem('calcHistory', JSON.stringify(history));
    }

    function renderHistory() {
        historyList.innerHTML = '';
        history.forEach(item => {
            const el = document.createElement('div');
            el.className = 'history-item';
            el.innerHTML = `
                <div class="history-expr">${item.expr} =</div>
                <div class="history-res">${item.res}</div>
            `;
            el.addEventListener('click', () => {
                currentExpr = item.expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
                resDisplay.textContent = item.res;
                updateDisplay();
                // Close panel on mobile after selection
                if (window.innerWidth <= 768) {
                    appContainer.classList.remove('show-history');
                }
            });
            historyList.appendChild(el);
        });
    }
});
