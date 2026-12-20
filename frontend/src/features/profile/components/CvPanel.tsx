import styles from './CvPanel.module.css';
import { useEffect, useRef, useState } from 'react';
import { apiClient } from '../../../api/client';
import { Button } from '../../../components/common/Button';

export default function CvPanel() {
  const picker = useRef<HTMLInputElement>(null);
  const [saved,setSaved] = useState<{name:string; size:number; date?:string}>();
  const sizeLabel = (bytes:number) => bytes < 1048576
    ? Math.ceil(bytes / 1024) + ' KB'
    : (bytes / 1048576).toLocaleString('vi-VN',{maximumFractionDigits:2}) + ' MB';
  const [url,setUrl]=useState('');
  const [file,setFile]=useState<File>();
  const [busy,setBusy]=useState(true);
  const [message,setMessage]=useState('Đang kiểm tra CV…');
  const [loadFailed,setLoadFailed]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    apiClient.get<Blob>('/profile/cv',{responseType:'blob',signal:controller.signal})
      .then(({data,status,headers})=>{
        if(controller.signal.aborted) return;
        if(status===200) {
          setSaved({name:decodeURIComponent(headers['x-cv-name'] || 'CV.pdf'),size:data.size,date:headers['last-modified']});
          setUrl(URL.createObjectURL(data));
        }
        setMessage(status===200?'Đã lưu CV.':'Chưa có CV.');
      }).catch(()=>{
        if (controller.signal.aborted) return;
        setLoadFailed(true);
        setMessage('Không tải được CV. Hãy tải lại trang trước khi thay tệp.');
      })
      .finally(()=>{if(!controller.signal.aborted) setBusy(false);});
    return ()=>controller.abort();
  },[]);
  useEffect(()=>()=>{if(url) URL.revokeObjectURL(url);},[url]);

  async function upload() {
    if(!file || busy) return;
    if(file.type!=='application/pdf' || !file.size || file.size>5242880) {
      setMessage('Chọn tệp PDF hợp lệ tối đa 5 MB.');
      return;
    }
    setBusy(true);
    try {
      const {headers}=await apiClient.put('/profile/cv',file,{
        headers:{'Content-Type':'application/pdf','X-CV-Name':encodeURIComponent(file.name)}
      });
      setSaved({name:file.name,size:file.size,date:headers['last-modified']});
      setUrl(URL.createObjectURL(file));
      setMessage('Tải CV lên thành công.');
      setFile(undefined);
    } catch { setMessage('Không thể lưu CV. Hãy dùng PDF đọc được, không có mật khẩu và thử lại.'); }
    finally { setBusy(false); }
  }

  return <section className={styles.panel} aria-labelledby="cv-heading">
    <h2 id="cv-heading">CV của tôi</h2>
    <p role="status">{message}</p>
    {saved && url && <div className={styles.saved}>
      <strong>{saved.name}</strong>
      <span>{sizeLabel(saved.size)}{saved.date && <> · Cập nhật lúc <time dateTime={new Date(saved.date).toISOString()}>
        {new Date(saved.date).toLocaleString('vi-VN',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',year:'numeric'})}
      </time></>}</span>
      <a href={url} target="_blank" rel="noopener noreferrer">Xem CV đã tải lên ↗</a>
    </div>}
    <p id="cv-help">Chọn tệp PDF tối đa 5 MB{url?' để thay CV hiện tại':''}.</p>
    <input ref={picker} hidden id="cv-file" type="file" accept="application/pdf" aria-label="Chọn CV"
      onChange={e=>{
        const next=e.target.files?.[0];
        e.target.value='';
        if(!next) return;
        setFile(next);
        setMessage(url?'CV hiện tại vẫn được giữ cho đến khi bạn nhấn Thay CV.':'Đã chọn tệp. Nhấn Tải CV lên để lưu.');
      }} />
    {file && <strong>{file.name} · {sizeLabel(file.size)}</strong>}
    <div className={styles.actions}>
      <Button type="button" variant="outline" aria-describedby="cv-help"
        disabled={busy || loadFailed} onClick={()=>picker.current?.click()}>{file?'Chọn lại':'Chọn tệp PDF'}</Button>
      {file && <Button type="button" isLoading={busy} onClick={upload}>{url?'Thay CV':'Tải CV lên'}</Button>}
    </div>
  </section>;
}
