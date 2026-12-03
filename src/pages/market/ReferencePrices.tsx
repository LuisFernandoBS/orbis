import {useEffect,useMemo,useRef,useState,type FormEvent,type CSSProperties} from 'react';
import {CalendarDays,ImagePlus,LayoutGrid,Link as LinkIcon,MapPin,PackageOpen,Pencil,Plus,Search,Store,Tag,Trash2,X} from 'lucide-react';
import type {ReferencePrice} from '../../types';
import {useStore,set} from '../../store';
import {addReferencePrice,removeReferencePrice,updateReferencePrice,MKT_CATS,subcategoriesFor} from '../../services/market';
import {Confirm,Modal,Money,toast} from '../../components/ui';
import {brl} from '../../utils';
import {supabase} from '../../services/supabase';

const todayLocal=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const dateLabel=(date:string)=>{const [y,m,d]=date.split('-').map(Number);return new Date(y,m-1,d).toLocaleDateString('pt-BR')};
const categoryColor=(category:string)=>category==='Alimentos'?'#F0B86E':category==='Bebidas'?'#60A5FA':category==='Limpeza'?'#42D6D0':category.toLowerCase().includes('higiene')?'#F472B6':'#B69CFF';
const referenceSource=(value:string):string|null=>{try{const host=new URL(value).hostname.toLowerCase();const match=(domains:string[])=>domains.some(domain=>host===domain||host.endsWith('.'+domain));if(match(['atacadao.com.br']))return'Atacadão';if(match(['shopee.com.br','shopee.com','shopee.sg','shp.ee','shope.ee']))return'Shopee';if(match(['mercadolivre.com.br','mercadolivre.com','mercadolibre.com','meli.la']))return'Mercado Livre';if(match(['amazon.com.br','amazon.com','amzn.to']))return'Amazon';return null}catch{return null}};

export default function MarketReferencePrices(){
  const s=useStore();const records=s.market.referencePrices??[];
  const [q,setQ]=useState('');const [catFilter,setCatFilter]=useState('');
  const [showModal,setShowModal]=useState(false);const [editId,setEditId]=useState<string|null>(null);const [deleteId,setDeleteId]=useState<string|null>(null);
  const categories=[...new Set([...MKT_CATS,...records.map(r=>r.category).filter(Boolean)])];
  const counts=useMemo(()=>records.reduce<Record<string,number>>((all,r)=>{if(r.category)all[r.category]=(all[r.category]??0)+1;return all},{}),[records]);
  const filtered=[...records].filter(r=>{
    if(q&&!r.name.toLocaleLowerCase('pt-BR').includes(q.toLocaleLowerCase('pt-BR')))return false;
    if(catFilter&&r.category!==catFilter)return false;
    return true;
  }).sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt));
  const editing=editId?records.find(r=>r.id===editId)??null:null;
  const openNew=()=>{setEditId(null);setShowModal(true)};
  const openEdit=(id:string)=>{setEditId(id);setShowModal(true)};
  const closeModal=()=>{setShowModal(false);setEditId(null)};
  return <section className="ref-page">
    <header className="ref-heading">
      <div><div className="ref-eyebrow"><span/>MERCADO · SEU CATÁLOGO PESSOAL</div><h1>Preços de referência</h1><p className="sub">Cadastre os preços que você encontra no mercado para usar como referência na sua lista de compras.</p></div>
    </header>

    <section className="ref-banner"><div className="ref-banner-icon"><Tag size={28}/></div><div className="ref-banner-copy"><strong>Economize de verdade!</strong><span>Mantenha uma referência de preços dos produtos que você costuma comprar.</span></div><div className="ref-banner-art" aria-hidden="true"><div className="ref-banner-orbit"/><div className="ref-banner-token"><span>R$</span><b>↗</b></div><i/><i/><i/></div></section>

    <div className="ref-tools"><label className="ref-search"><Search size={18}/><input aria-label="Buscar produto" placeholder="Buscar produto..." value={q} onChange={e=>setQ(e.target.value)}/>{q&&<button type="button" className="ib" aria-label="Limpar busca" onClick={()=>setQ('')}><X size={15}/></button>}</label>
      <select className="ref-select" aria-label="Filtrar por categoria" value={catFilter} onChange={e=>setCatFilter(e.target.value)}><option value="">Todas as categorias</option>{categories.map(c=><option key={c} value={c}>{c}</option>)}</select>
      <button className="btn ref-add" onClick={openNew}><Plus size={18}/>Adicionar preço</button>
    </div>

    <div className="ref-chips" role="group" aria-label="Categorias rápidas">
      <button className={'ref-chip'+(!catFilter?' active':'')} onClick={()=>setCatFilter('')}><LayoutGrid size={15}/>Todos <span>{records.length}</span></button>
      {categories.filter(c=>counts[c]).map(c=><button key={c} className={'ref-chip'+(catFilter===c?' active':'')} onClick={()=>setCatFilter(catFilter===c?'':c)}><Tag size={14}/>{c}<span>{counts[c]??0}</span></button>)}
    </div>

    {filtered.length?<div className="ref-grid">{filtered.map(record=><article className="ref-card" key={record.id}>
      <div className="ref-card-main"><div className="ref-product-image">{record.imageUrl?<img src={record.imageUrl} alt={record.name} loading="lazy" onError={e=>{e.currentTarget.style.display='none'}}/>:<div className="ref-image-placeholder"><PackageOpen size={27}/></div>}</div>
        <div className="ref-product-info"><h2 title={record.name}>{record.name}</h2><div className="ref-category-line">{record.category&&<span className="ref-category" style={{'--ref-cat':categoryColor(record.category)} as CSSProperties}>{record.category}</span>}{record.subcategory&&<span className="ref-subcategory" title={record.subcategory}>{record.subcategory}</span>}</div>
          <div className="ref-meta"><span><Store size={14}/>{record.store}</span><span><CalendarDays size={14}/>{dateLabel(record.date)}</span></div>
        </div><strong className="ref-price">{brl(record.price)}</strong>
      </div>
      <div className="ref-card-actions"><span><MapPin size={13}/>Preço anotado manualmente</span><div><button className="ib" title="Editar registro" aria-label={`Editar ${record.name}`} onClick={()=>openEdit(record.id)}><Pencil size={16}/></button><button className="ib danger" title="Excluir registro" aria-label={`Excluir ${record.name}`} onClick={()=>setDeleteId(record.id)}><Trash2 size={16}/></button></div></div>
    </article>)}</div>:<div className="ref-empty"><div><PackageOpen size={25}/></div><h2>{records.length?'Nenhum preço encontrado':'Seu catálogo ainda está vazio'}</h2><p>{records.length?'Tente ajustar a busca ou os filtros.':'Registre manualmente o primeiro preço que encontrar no mercado.'}</p>{!records.length&&<button className="btn" onClick={openNew}><Plus size={16}/>Adicionar primeiro preço</button>}</div>}

    <aside className="ref-tip"><div className="ref-tip-icon"><Tag size={20}/></div><div><b>Dica do Orbis</b><p>Esses valores são suas anotações e podem ajudar a estimar futuras listas de compras. Cada cadastro fica salvo como uma observação independente.</p></div></aside>

    {showModal&&<ReferencePriceModal key={editing?.id??'new'} record={editing} stores={[...new Set([...(s.market.referenceStores??[]),...records.map(r=>r.store)].filter(Boolean))]} customSubcategories={records.map(r=>r.subcategory??'').filter(Boolean)} onClose={closeModal} onSave={(input,imageIssue)=>{set(st=>({...st,market:editing?updateReferencePrice(st.market,editing.id,input):addReferencePrice(st.market,input)}));toast(imageIssue?'Preço salvo sem imagem: '+imageIssue:editing?'Preço atualizado':'Preço registrado');closeModal()}}/>}
    {deleteId&&records.find(r=>r.id===deleteId)&&<Confirm title="Excluir preço de referência" msg={<>Deseja excluir o registro de <b>{records.find(r=>r.id===deleteId)?.name}</b>? Outros registros do mesmo produto serão mantidos.</>} confirmLabel="Excluir preço" onCancel={()=>setDeleteId(null)} onConfirm={()=>{set(st=>({...st,market:removeReferencePrice(st.market,deleteId)}));toast('Registro excluído');setDeleteId(null)}}/>}
  </section>;
}

function ReferencePriceModal({record,stores,customSubcategories,onClose,onSave}:{record:ReferencePrice|null;stores:string[];customSubcategories:string[];onClose:()=>void;onSave:(data:Omit<ReferencePrice,'id'|'createdAt'|'updatedAt'>,imageIssue?:string)=>void}){
  const [imageUrl,setImageUrl]=useState(record?.imageUrl??'');const [imageFile,setImageFile]=useState<File|null>(null);const [imageLink,setImageLink]=useState('');const [showImageLink,setShowImageLink]=useState(false);const [busy,setBusy]=useState(false);const fileRef=useRef<HTMLInputElement>(null);
  const [productLink,setProductLink]=useState('');const [extracting,setExtracting]=useState(false);const [extractStatus,setExtractStatus]=useState('');const [name,setName]=useState(record?.name??'');const [store,setStore]=useState(record?.store??'');const [productPrice,setProductPrice]=useState(record?.price??0);const [priceKey,setPriceKey]=useState(0);const [category,setCategory]=useState(record?.category??'');const [subcategory,setSubcategory]=useState(record?.subcategory??'');
  const nameEdited=useRef(Boolean(record));const storeEdited=useRef(Boolean(record));const priceEdited=useRef(Boolean(record));const imageEdited=useRef(Boolean(record?.imageUrl));const source=referenceSource(productLink);
  useEffect(()=>()=>{if(imageUrl.startsWith('blob:'))URL.revokeObjectURL(imageUrl)},[imageUrl]);
  useEffect(()=>{if(!productLink.trim()||!source){setExtractStatus('');setExtracting(false);return}let active=true;const timer=setTimeout(async()=>{setExtracting(true);setExtractStatus('Link de '+source+' detectado. Buscando dados publicos...');try{const {data:{session}}=await supabase.auth.getSession();if(!session?.access_token)throw new Error('Entre na sua conta para identificar o produto.');const response=await fetch('/api/offers/image',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${session.access_token}`},body:JSON.stringify({url:productLink.trim()})});const result=await response.json();if(!response.ok)throw new Error(result.error||'Nao foi possivel ler os dados deste produto.');if(!active)return;const filled:string[]=[];if(typeof result.productName==='string'&&result.productName.trim()&&!nameEdited.current){setName(result.productName.trim());filled.push('nome')}if(typeof result.store==='string'&&result.store.trim()&&!storeEdited.current){setStore(result.store.trim());filled.push('estabelecimento')}if(typeof result.price==='number'&&result.price>0&&!priceEdited.current){setProductPrice(result.price);setPriceKey(k=>k+1);filled.push('preco')}if(typeof result.imageUrl==='string'&&result.imageUrl&&!imageEdited.current){setImageUrl(result.imageUrl);setImageFile(null);setImageLink('');setShowImageLink(false);filled.push('imagem')}setExtractStatus(filled.length?'Dados preenchidos: '+filled.join(', ')+'.':result.imageUrl||result.productName||result.price?'Os dados encontrados nao substituiram campos editados.':'Nao encontramos dados publicos; preencha os campos manualmente.')}catch(error){if(active)setExtractStatus(error instanceof Error?error.message:'Falha ao identificar o produto.')}finally{if(active)setExtracting(false)}},650);return()=>{active=false;clearTimeout(timer)}},[productLink,source]);
  const allCategories=[...new Set([...MKT_CATS,...(record?.category?[record.category]:[])])];const allSubcategories=subcategoriesFor(category,customSubcategories);
  const uploadImage=async(file:File)=>{if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('Use uma imagem JPG, PNG ou WebP.');if(file.size>3_000_000)throw new Error('A imagem deve ter ate 3 MB.');const dataUrl=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error('Nao foi possivel ler a imagem.'));reader.readAsDataURL(file)});const {data:{session}}=await supabase.auth.getSession();if(!session?.access_token)throw new Error('Entre na sua conta para enviar a imagem.');const response=await fetch('/api/offers/image',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${session.access_token}`},body:JSON.stringify({imageDataUrl:dataUrl})});const result=await response.json();if(!response.ok||typeof result.imageUrl!=='string')throw new Error(result.error||'Nao foi possivel salvar a imagem.');return result.imageUrl};
  const uploadImageLink=async(url:string)=>{const {data:{session}}=await supabase.auth.getSession();if(!session?.access_token)throw new Error('Entre na sua conta para enviar a imagem.');const response=await fetch('/api/offers/image',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${session.access_token}`},body:JSON.stringify({imageUrl:url})});const result=await response.json();if(!response.ok||typeof result.imageUrl!=='string')throw new Error(result.error||'Nao foi possivel salvar a imagem do link.');return result.imageUrl};
  const submit=async(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.currentTarget)) as Record<string,string>;const price=Number(data.price);if(!data.name?.trim()||!data.store?.trim()||!data.date||!Number.isFinite(price)||price<=0){toast('Preencha nome, preco valido, estabelecimento e data.');return}if(showImageLink&&imageLink.trim()&&!/^https:\/\//i.test(imageLink.trim())){toast('Informe um link de imagem HTTPS.');return}setBusy(true);let savedImage=imageUrl;let imageIssue:string|undefined;try{if(imageFile)savedImage=await uploadImage(imageFile);else if(showImageLink&&imageLink.trim())savedImage=await uploadImageLink(imageLink.trim())}catch(error){imageIssue=error instanceof Error?error.message:'Falha ao enviar a imagem.';savedImage=record?.imageUrl??''}onSave({name:data.name.trim().replace(/\s+/g,' '),price,store:data.store.trim().replace(/\s+/g,' '),category:data.category.trim(),subcategory:data.subcategory.trim(),date:data.date,imageUrl:savedImage||undefined},imageIssue)};
  const previewUrl=showImageLink&&imageLink.trim()?imageLink.trim():imageUrl;
  return <Modal title={record?'Editar pre\u00e7o de refer\u00eancia':'Adicionar pre\u00e7o de refer\u00eancia'} onClose={onClose}>
    <form className="form ref-form" onSubmit={submit}>
      <label className="ref-full ref-product-url"><span>Link do produto para preencher automaticamente</span><input type="url" inputMode="url" autoCapitalize="none" autoCorrect="off" value={productLink} onChange={e=>setProductLink(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')e.preventDefault()}} placeholder="Cole um link do Atacadão, Shopee, Mercado Livre ou Amazon"/><small>O Orbis vai tentar localizar o nome, estabelecimento, preço e imagem publicamente disponíveis.</small></label>
      {extractStatus&&<div className={'ref-product-link-status'+(extracting?' is-loading':'')} role="status">{extracting&&<span className="ref-status-spinner"/>}{extractStatus}</div>}
      <label className="ref-full">Nome do produto *<input name="name" required maxLength={120} autoFocus value={name} onChange={e=>{nameEdited.current=true;setName(e.target.value)}} placeholder="Ex.: Multiuso Yp&ecirc; 500ml"/></label>
      <label>Pre&ccedil;o (R$) *<Money key={priceKey} name="price" required defaultValue={productPrice} onValueChange={()=>{priceEdited.current=true}}/></label>
      <label>Data da consulta *<input name="date" type="date" required defaultValue={record?.date??todayLocal()}/></label>
      <label className="ref-full">Estabelecimento *<input name="store" required maxLength={100} list="reference-price-stores" value={store} onChange={e=>{storeEdited.current=true;setStore(e.target.value)}} placeholder="Ex.: Atacad&atilde;o, Assa&iacute;, Carrefour"/><datalist id="reference-price-stores">{stores.map(store=><option key={store} value={store}/>)}</datalist></label>
      <label className="ref-full">Categoria<input name="category" list="reference-price-categories" value={category} onChange={e=>setCategory(e.target.value)} placeholder="Selecione ou digite uma categoria"/><datalist id="reference-price-categories">{allCategories.map(c=><option key={c} value={c}/>)}</datalist></label>
      <label className="ref-full">Subcategoria / seção<input name="subcategory" list="reference-price-subcategories" value={subcategory} onChange={e=>setSubcategory(e.target.value)} placeholder="Ex.: Leites e derivados"/><datalist id="reference-price-subcategories">{allSubcategories.map(c=><option key={c} value={c}/>)}</datalist><small>Use a seção para juntar produtos que costumam ficar próximos.</small></label>
      <div className="ref-image-field ref-full"><span>Imagem do produto <small>opcional</small></span>
        {previewUrl&&<div className="ref-image-current"><img src={previewUrl} alt="Pr&eacute;via do produto" onError={e=>{e.currentTarget.style.opacity='0.25'}}/>{imageFile&&<small>{imageFile.name}</small>}</div>}
        <div className="ref-image-actions"><button type="button" className="btn sm ghost" onClick={()=>{setShowImageLink(false);setImageLink('');fileRef.current?.click()}}><ImagePlus size={15}/>{previewUrl?'Trocar por arquivo':'Selecionar arquivo'}</button><button type="button" className="btn sm ghost" onClick={()=>{imageEdited.current=true;setShowImageLink(v=>!v);setImageFile(null);if(fileRef.current)fileRef.current.value=''}}><LinkIcon size={15}/>{showImageLink?'Fechar link':'Adicionar por link'}</button>{previewUrl&&<button type="button" className="btn sm ghost danger" onClick={()=>{imageEdited.current=true;setImageUrl('');setImageFile(null);setImageLink('');setShowImageLink(false);if(fileRef.current)fileRef.current.value=''}}><Trash2 size={14}/>Remover imagem</button>}</div>
        {showImageLink&&<label className="ref-image-link-input">Link direto da imagem<input type="url" inputMode="url" autoCapitalize="none" autoCorrect="off" value={imageLink} onChange={e=>{imageEdited.current=true;setImageLink(e.target.value)}} placeholder="https://.../imagem.jpg" required/></label>}
        {showImageLink&&imageLink.startsWith('https://')&&<small className="ref-image-link-hint">O link ser&aacute; validado e a imagem salva junto com o registro.</small>}
        <small>Arquivo JPG, PNG ou WebP: at&eacute; 3 MB &middot; link: at&eacute; 5 MB</small><input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e=>{const file=e.target.files?.[0];if(file){imageEdited.current=true;setImageFile(file);setImageLink('');setShowImageLink(false);setImageUrl(URL.createObjectURL(file))}}}/>
      </div>
      <div className="ref-form-actions ref-full"><button type="button" className="btn ghost" onClick={onClose} disabled={busy}>Cancelar</button><button className="btn" disabled={busy}>{busy?'Salvando...':record?'Salvar altera\u00e7\u00f5es':'Salvar pre\u00e7o'}</button></div>
    </form>
  </Modal>;
}
