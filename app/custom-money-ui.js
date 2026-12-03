(()=>{
 const input=$('customBank'),hint=$('customBankHint');let invalid=false;
 const original=buttonState;
 buttonState=function(){original();const m=slot()?.money;input.disabled=busy||!m?.supported;input.max=String(m?.max_bank??0);if(invalid)$('applyMoney').disabled=true;};
 const oldRender=render;
 render=function(){invalid=false;oldRender();input.value=typeof bankChoice==='number'?String(bankChoice):'';input.setCustomValidity('');hint.textContent=slot()?.money?'Set any whole-dollar bank balance from $0 to '+fmt(slot().money.max_bank)+'. Raises or lowers your shared bank.':'Decrypt and choose a save slot first.';};
 input.oninput=()=>{const text=input.value.trim(),max=slot()?.money?.max_bank;const amount=Number(text);invalid=text!==''&&(!/^\d+$/.test(text)||!Number.isSafeInteger(amount)||amount<0||amount>max);bankChoice=text===''||invalid?undefined:amount;input.setCustomValidity(invalid?'Enter a whole-dollar amount between 0 and '+max+'.':'');hint.textContent=invalid?'Enter a whole-dollar amount from $0 to '+fmt(max)+'.':text===''?'Leave blank to keep the bank unchanged.':'Set shared bank to '+fmt(amount)+'.';$('moneyChoice').textContent=invalid?'Check your custom amount.':[bankChoice===undefined?'':'Bank: '+fmt(bankChoice),cashChoice?'Cash ('+$('cashCharacter').selectedOptions[0]?.textContent+'): $20,000':''].filter(Boolean).join(' + ')||'Choose a bank amount, cash, or both.';for(const b of document.querySelectorAll('[data-bank]'))b.classList.remove('selected');buttonState();};
 render();
})();
