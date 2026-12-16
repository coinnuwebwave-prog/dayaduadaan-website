/* Donation form: amount step, donor details step, then Razorpay Checkout.
   Shared by every page that has a "Make a donation" panel. Server side: /api/create-order and /api/verify. */
(function(){
  var c=document.getElementById('custom'),o=document.getElementById('outcome'),pay=document.getElementById('pay'),
      prog=document.getElementById('prog'),freq=document.getElementById('freq'),
      b=[].slice.call(document.querySelectorAll('.amt'));
  if(!c||!o||!pay||!prog||!freq)return;
  var MIN=100,MAX=500000,EMAIL='hello@dayaduadaan.com',details=null,busy=false;

  function inr(n){return '₹'+Number(n).toLocaleString('en-IN');}
  function amount(){return Number(c.value);}
  function every(){return freq.value==='monthly'?' every month':freq.value==='yearly'?' every year':'';}
  function problem(){
    var a=amount();
    if(!a||a<MIN)return 'Enter ₹100 or more to continue.';
    if(a%1)return 'Enter a whole amount in rupees.';
    if(a>MAX)return 'For gifts above '+inr(MAX)+', write to '+EMAIL+' for a bank transfer.';
    return '';
  }
  function say(msg,bad){o.textContent=msg;o.classList.toggle('don-bad',!!bad);}
  function refresh(){
    var p=problem();
    say(p||inr(amount())+every()+' goes to the programme you choose.',false);
    if(details&&!busy)pay.textContent=p?'Continue to payment':'Pay '+inr(amount())+every();
  }

  b.forEach(function(x){x.addEventListener('click',function(){
    b.forEach(function(y){y.setAttribute('aria-pressed',y===x?'true':'false');});
    c.value=x.dataset.amt;refresh();});});
  c.addEventListener('input',function(){
    b.forEach(function(y){y.setAttribute('aria-pressed',y.dataset.amt===c.value?'true':'false');});refresh();});
  freq.addEventListener('change',refresh);

  var css=document.createElement('style');
  css.textContent='.don-details{border-top:1px solid var(--rule);margin-top:1rem;padding-top:1rem}'
    +'.don-details h4{margin:0 0 .7rem;font-size:1.05rem;color:var(--ink)}'
    +'.don-details .opt{opacity:.8}'
    +'.don-details #d-pan{text-transform:uppercase}'
    +'.don-check{display:flex;gap:.6rem;align-items:flex-start;font-size:.86rem;line-height:1.45;color:var(--ink);margin:.2rem 0 .9rem;cursor:pointer}'
    +'.don-check input{width:1.15rem;height:1.15rem;margin:.1rem 0 0;flex:0 0 auto;accent-color:var(--marigold)}'
    +'.panel .don-check a,.panel .don-done a{color:var(--peacock)}'
    +'.outcome.don-bad{color:#B3261E;font-weight:600}'
    +'@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .outcome.don-bad{color:#FFB4A9}}'
    +':root[data-theme="dark"] .outcome.don-bad{color:#FFB4A9}'
    +'#pay[disabled]{opacity:.65;cursor:wait}'
    +'.don-done{outline:0}.don-done p{color:var(--ink);margin:0 0 .8rem}.don-done .ref{font-size:.88rem;color:var(--ink-soft);overflow-wrap:anywhere}';
  document.head.appendChild(css);

  function field(id,label,attrs,opt){
    return '<div class="field"><label for="'+id+'">'+label+(opt?' <span class="opt">('+opt+')</span>':'')+'</label><input id="'+id+'" '+attrs+'></div>';
  }
  function showDetails(){
    details=document.createElement('div');details.className='don-details';
    details.innerHTML='<h4>Your details</h4>'
      +field('d-name','Full name','type="text" autocomplete="name" maxlength="100"')
      +field('d-email','Email','type="email" autocomplete="email" maxlength="120"')
      +field('d-phone','Mobile number','type="tel" autocomplete="tel" inputmode="tel" maxlength="16"')
      +field('d-pan','PAN','type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="10"','optional, for an 80G receipt')
      +'<div id="d-address-wrap" hidden>'+field('d-address','Address','type="text" autocomplete="street-address" maxlength="250"','for the 80G receipt')+'</div>'
      +'<label class="don-check"><input id="d-indian" type="checkbox"><span>I am an Indian citizen giving from an Indian account, and I accept the <a href="/terms/" target="_blank" rel="noopener">terms</a> and the <a href="/cancellation-and-refund-policy/" target="_blank" rel="noopener">no-refund policy</a>.</span></label>';
    pay.parentNode.insertBefore(details,o);
    var pan=details.querySelector('#d-pan');
    pan.addEventListener('input',function(){document.getElementById('d-address-wrap').hidden=!pan.value.trim();});
    details.addEventListener('keydown',function(e){if(e.key==='Enter'&&e.target.type!=='checkbox'&&e.target.tagName==='INPUT'){e.preventDefault();pay.click();}});
    refresh();
    document.getElementById('d-name').focus();
    loadCheckout().catch(function(){});
  }

  function val(id){return document.getElementById(id).value.trim();}
  function readDonor(){
    function bad(id,msg){document.getElementById(id).focus();say(msg,true);return null;}
    var d={name:val('d-name'),email:val('d-email'),phone:val('d-phone'),pan:val('d-pan').toUpperCase(),address:val('d-address'),
           indian:document.getElementById('d-indian').checked};
    var digits=d.phone.replace(/[\s-]/g,'').replace(/^(\+?91|0)(?=\d{10}$)/,'');
    if(d.name.length<2)return bad('d-name','Please enter your full name.');
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email))return bad('d-email','Please enter a valid email address.');
    if(!/^[6-9]\d{9}$/.test(digits))return bad('d-phone','Please enter a valid 10-digit Indian mobile number.');
    if(d.pan&&!/^[A-Z]{5}\d{4}[A-Z]$/.test(d.pan))return bad('d-pan','Please check your PAN. It should look like ABCDE1234F.');
    if(d.pan&&d.address.length<10)return bad('d-address','Please enter your address. It is needed for an 80G receipt.');
    if(!d.indian)return bad('d-indian','Please tick the box to confirm before you pay.');
    return d;
  }

  var loading=null;
  function loadCheckout(){
    if(window.Razorpay)return Promise.resolve();
    if(!loading)loading=new Promise(function(ok,no){
      var s=document.createElement('script');s.src='https://checkout.razorpay.com/v1/checkout.js';
      s.onload=ok;s.onerror=function(){loading=null;s.remove();no(new Error('checkout'));};
      document.head.appendChild(s);});
    return loading;
  }
  function post(url,data){
    return fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
      .then(function(r){return r.json().catch(function(){return {};}).then(function(j){return {ok:r.ok,status:r.status,body:j};});});
  }
  function setBusy(on,label){busy=on;pay.disabled=on;if(on)pay.textContent=label;else refresh();}

  /* state: verified, or unconfirmed (donor was charged or may have been, but we could not check the result) */
  function done(paymentId,verified){
    var panel=pay.closest('.panel'),box=document.createElement('div'),h=document.createElement('h3'),p=document.createElement('p'),
        r=document.createElement('p'),q=document.createElement('p');
    box.className='don-done';box.tabIndex=-1;box.setAttribute('role','status');
    if(verified){
      h.textContent='Thank you';
      p.textContent='We have received your donation of '+inr(paid.amount)+paid.every+(paid.programme?' for '+paid.programme:'. It will go where it is needed most')+'.';
    }else{
      h.textContent='We are checking your payment';
      p.textContent='Please do not pay again. Write to us with the payment ID below and we will confirm it for you.';
    }
    r.className='ref';r.textContent='Payment ID: '+paymentId;
    q.className='ref';q.innerHTML='Keep this ID for your records. Questions? <a href="mailto:'+EMAIL+'">'+EMAIL+'</a>';
    box.appendChild(h);box.appendChild(p);box.appendChild(r);box.appendChild(q);
    panel.innerHTML='';panel.appendChild(box);box.focus({preventScroll:true});box.scrollIntoView({block:'center'});
  }

  var paid={};
  function start(){
    var p=problem();
    if(p){c.focus();say(p,true);return;}
    if(!details){showDetails();return;}
    var d=readDonor();if(!d)return;
    paid={amount:amount(),every:every(),programme:prog.value==='general'?'':prog.options[prog.selectedIndex].text};
    d.amount=amount();d.programme=prog.value;d.frequency=freq.value;
    setBusy(true,'Opening secure payment…');say('Opening Razorpay…');
    Promise.all([post('/api/create-order',d),loadCheckout()]).then(function(a){
      var r=a[0];
      if(!r.ok)throw {shown:r.body.error||'We could not start the payment. Please try again.'};
      var x=r.body,failed='',opts={
        key:x.key,amount:x.amount,currency:x.currency,name:'Daya Dua Daan Foundation',description:x.description,
        image:'https://www.dayaduadaan.com/assets/icon-180.png',prefill:x.prefill,theme:{color:'#0F4A43'},
        handler:function(res){
          setBusy(true,'Confirming your payment…');say('Confirming your payment…');
          post('/api/verify',res).then(function(v){done(res.razorpay_payment_id,v.ok&&v.body.verified===true);})
            .catch(function(){done(res.razorpay_payment_id,false);});
        },
        modal:{ondismiss:function(){setBusy(false);say(failed||'Payment was not completed. You can try again when you are ready.',!!failed);}}
      };
      if(x.subscription_id)opts.subscription_id=x.subscription_id;else opts.order_id=x.order_id;
      var rz=new window.Razorpay(opts);
      rz.on('payment.failed',function(f){failed='The payment did not go through. '+((f&&f.error&&f.error.description)||'Please try again or use another method.');});
      rz.open();
    }).catch(function(e){
      setBusy(false);
      say(e&&e.shown||'We could not reach the payment service. Please check your connection and try again.',true);
    });
  }
  pay.addEventListener('click',function(){if(!busy)start();});
  refresh();
})();
