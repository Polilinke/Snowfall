use tauri::{menu::{Menu,MenuItem},tray::TrayIconBuilder,Emitter,Manager,WindowEvent};
#[tauri::command]
fn app_ready()->&'static str { "Winterfall desktop service ready" }
#[cfg_attr(mobile,tauri::mobile_entry_point)]
pub fn run(){
 tauri::Builder::default().plugin(tauri_plugin_opener::init()).invoke_handler(tauri::generate_handler![app_ready])
 .on_window_event(|window,event|{if let WindowEvent::CloseRequested{api,..}=event{api.prevent_close();let _=window.hide();}})
 .setup(|app|{
  let show=MenuItem::with_id(app,"show","Open Winterfall",true,None::<&str>)?;
  let pause=MenuItem::with_id(app,"pause","Pause atmosphere",true,None::<&str>)?;
  let sep=tauri::menu::PredefinedMenuItem::separator(app)?;
  let quit=MenuItem::with_id(app,"quit","Quit Winterfall",true,None::<&str>)?;
  let menu=Menu::with_items(app,&[&show,&pause,&sep,&quit])?;
  let _tray=TrayIconBuilder::new().menu(&menu).tooltip("Winterfall").on_menu_event(|app,event|match event.id().as_ref(){
   "show"=>{if let Some(w)=app.get_webview_window("main"){let _=w.show();let _=w.set_focus();}},
   "pause"=>{if let Some(w)=app.get_webview_window("main"){let _=w.emit("winterfall://toggle-pause",());}},
   "quit"=>app.exit(0),_=>{}
  }).build(app)?;Ok(())
 }).run(tauri::generate_context!()).expect("error while running Winterfall");
}
