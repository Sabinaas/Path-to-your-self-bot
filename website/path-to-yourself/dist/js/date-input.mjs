// Text inputs keep the numeric mobile keyboard; separators are supplied here.
export function formatDateDigits(value){
 const digits=value.replace(/\D/g,'').slice(0,8);
 return digits.slice(0,2)+(digits.length>=2?'.':'')+digits.slice(2,4)+(digits.length>=4?'.':'')+digits.slice(4);
}
export function bindDateInput(input){
 input.type='text';input.inputMode='numeric';input.maxLength=10;
 input.placeholder='ДД.ММ.ГГГГ';
 input.addEventListener('input',event=>{
  // Let the browser delete normally, including separators and selected text.
  // Re-inserting dots here traps Backspace on some mobile keyboards.
  if(event.inputType?.startsWith('delete')||event.isComposing)return;
  const original=input.value,position=input.selectionStart;
  // Editing a day/month must not pull digits from the following segment.
  if(position!==original.length&&original.includes('.'))return;
  const count=original.slice(0,position).replace(/\D/g,'').length;
  input.value=formatDateDigits(original);
  let caret=0,seen=0;
  while(caret<input.value.length&&seen<count){if(/\d/.test(input.value[caret]))seen++;caret++;}
  if(input.value[caret]==='.')caret++;
  input.setSelectionRange(caret,caret);
 });
}
