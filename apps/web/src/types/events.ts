export interface EventItem {
 id:string;title:string;description:string;institution_id:string;institution_name:string;category_name:string;city_name:string;
 district_name?:string;venue_name?:string;address?:string;latitude?:number;longitude?:number;starts_at?:string;ends_at?:string;
 status:string;lifecycle_state?:string;environment:string;fee_minor:number|null;demo:boolean;verification_status?:string;distance_km?:number|null;
 application_state:string;application_url?:string;application_deadline?:string;capacity?:number;min_age?:number;max_age?:number;
 accessibility_info?:string;updated_at:string;requirements_status:string;
 source_name?:string|null;source_url?:string|null;license_url?:string|null;image_url?:string|null;
 source_category?:string|null;admission?:string|null;
 map_location?:{latitude:number;longitude:number;precision:'venue'|'district'|'city';label:string};
 time_precision?:'exact'|'start'|'date'|null;
 requirements?:{id:string;description:string;required:boolean}[];documents?:{id:string;name:string;required:boolean}[]
}
export interface RefItem{id:string;name:string;city_id?:string;latitude?:number;longitude?:number;map_latitude?:number;map_longitude?:number}
export interface Page<T>{items:T[];page:number;pageSize:number;total:number}
export const money=(minor:number|null|undefined)=>minor==null?'Ücret bilinmiyor':Number(minor)===0?'Ücretsiz':
 new Intl.NumberFormat('tr-TR',{style:'currency',currency:'TRY'}).format(Number(minor)/100)
export const eventFee=(event:EventItem)=>event.fee_minor==null&&event.admission?.toLocaleLowerCase('tr').startsWith('ücretli')
 ? 'Ücretli · tutar açıklanmadı' : money(event.fee_minor)
export const datetime=(value:string|undefined,withTime=true)=>value?new Intl.DateTimeFormat('tr-TR',{
 dateStyle:'medium',...(withTime?{timeStyle:'short' as const}:{}),timeZone:'Europe/Istanbul',
}).format(new Date(value)):'Tarih açıklanmadı'
export const statusLabels:Record<string,string>={draft:'Taslak',published:'Yayında',cancelled:'İptal edildi',archived:'Arşivlendi',past:'Geçmiş etkinlik',open:'Başvuru açık',closed:'Başvuru kapalı',not_required:'Başvuru gerekmiyor',unknown:'Durum bilinmiyor',ELIGIBLE:'Uygun',INELIGIBLE:'Uygun değil',NEEDS_REVIEW:'Kontrol gerekli'}
