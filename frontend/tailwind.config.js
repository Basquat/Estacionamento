/** @type {import('tailwindcss').Config} */
module.exports = {
    darkMode: 'class',
    content: ['./src/**/*.jsx', '../src/main/resources/static/index.html'],
    theme: {
      extend: {
        fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui'] },
        colors: {
          brand: { 50:'#FFFBEB',100:'#FEF3C7',200:'#FDE68A',300:'#FCD34D',400:'#FBBF24',500:'#F59E0B',600:'#F59E0B',700:'#B45309',800:'#92400E',900:'#78350F',950:'#451A03' },
          zinc: { 50:'#fafaf9',100:'#F7F6F3',200:'#e7e5e0',300:'#d3d1cb',400:'#a3a19b',500:'#75736e',600:'#55534f',700:'#3a3b3f',800:'#26282d',900:'#17191D',950:'#0f1114' }
        },
        boxShadow: { 'glow': '0 0 0 4px rgb(245 158 11 / 25%)' },
        keyframes: {
          fadeIn: { '0%': { opacity: 0, transform:'translateY(8px)' }, '100%': { opacity: 1, transform:'translateY(0)'} },
          pop: { '0%': { transform:'scale(0.95)', opacity:0 }, '100%': { transform:'scale(1)', opacity:1 }},
          blink: { '0%,100%':{opacity:.4}, '50%':{opacity:1} },
          slideUp: { '0%': { transform:'translateY(100%)' }, '100%': { transform:'translateY(0)' } }
        },
        animation: {
          fadeIn: 'fadeIn .35s ease-out',
          pop: 'pop .2s ease-out',
          blink: 'blink 1.2s ease-in-out infinite',
          slideUp: 'slideUp .25s ease-out'
        }
      }
    }
  };
