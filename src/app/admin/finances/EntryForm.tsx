'use client';
import {useState} from 'react';
import {estimateFee,type FinanceEntry} from '@/lib/finance';
import {saveEntry} from './actions';
export type Candidate={id:string;date:string;label:string;minutes:number;source:'internal'|'bookmycoach'};
export default function EntryForm({anchor,entry,candidate}:{anchor:string;entry?:FinanceEntry;candidate?:Candidate}){
 const [minutes,setMinutes]=useState(entry?.minutes??candidate?.minutes??90),[fee,setFee]=useState((entry?.fee_cents??0)/100),[players,setPlayers]=useState(4),[mode,setMode]=useState('manual');
 const calc=(m:string,min:number,p:number)=>{setMode(m);setMinutes(min);setPlayers(p);if(m!=='manual')setFee(estimateFee(m,min,p,0)/100)};
 return <form action={saveEntry} className="form finance-form">
 <input type="hidden" name="anchor" value={anchor}/><input type="hidden" name="id" value={entry?.id??''}/><input type="hidden" name="source" value={entry?.source??candidate?.source??'manual'}/><input type="hidden" name="source_ref" value={entry?.source_ref??candidate?.id??''}/>
 <label>Date d'activité / encaissement<input type="date" name="activity_date" required defaultValue={entry?.activity_date??candidate?.date??anchor}/></label>
 <label>Libellé<input name="label" required maxLength={200} defaultValue={entry?.label??candidate?.label}/></label>
 <label>Activité<select name="category" defaultValue={entry?.category??'coaching'}><option value="coaching">Coaching</option><option value="tournoi">Tournoi (commission)</option></select></label>
 <label>Statut<select name="status" defaultValue={entry?.status??(candidate&&candidate.date>=new Date().toISOString().slice(0,10)?'potentiel':'acquis')}><option value="potentiel">Potentiel / prévision</option><option value="acquis">Acquis / montant encaissé</option><option value="annule">Annulé (exclu)</option></select></label>
 <label>CA encaissé ou estimé (€)<input name="revenue" type="number" step=".01" min="0" max="99999" required defaultValue={entry?entry.revenue_cents/100:''}/></label>
 <label>Durée (minutes)<input name="minutes" type="number" min="0" max="1440" value={minutes} onChange={e=>calc(mode,Number(e.target.value),players)} required/></label>
 <label>Règle redevance<select value={mode} onChange={e=>calc(e.target.value,minutes,players)}><option value="manual">Montant manuel</option><option value="individual">Individuel · 7,50 €/h</option><option value="hc">HC · 5 €/joueur/h</option><option value="hp">HP · 52 €/1h30 terrain</option><option value="none">Sans redevance</option></select></label>
 <label>Joueurs (calcul HC)<input type="number" min="0" max="30" value={players} onChange={e=>calc(mode,minutes,Number(e.target.value))}/></label>
 <label>Redevance / frais (€)<input name="fee" type="number" step=".01" min="0" max="99999" required value={fee} onChange={e=>{setMode('manual');setFee(Number(e.target.value))}}/></label>
 <label>Règlement redevance<select name="fee_paid" defaultValue={entry?entry.fee_paid===null?'unknown':entry.fee_paid?'yes':'no':'unknown'}><option value="unknown">Non renseigné</option><option value="yes">Réglée</option><option value="no">À régler</option></select></label>
 <label className="full">Note<input name="note" maxLength={1000} defaultValue={entry?.note} placeholder="Pack déjà encaissé, pass terrain, commission, correction…"/></label>
 <button className="btn full">Enregistrer</button>
 </form>
}
