import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, useNavigate, useLocation, useParams } from 'react-router-dom';
import Choosing from './Choosing/Choosing';
import './App.css';
import Home from './Home/Home';
import Results from './Results/Results';
import { Button, Spinner } from './MyLib';
import api from './api';
import Room from './Room/Room';

const pokeCenterUrl = 'https://64.media.tumblr.com/2ebf328e6e4a2bc57b0dc5c1b1004a5b/tumblr_pyffs3pYjQ1ywnabyo1_500.png';

function InfoPopup(props) {
  const [page, setPage] = useState(0);
  const pages = [
    <>One player hosts the game and shares the code or link with the other.</>,
    <>Each player pick a pokemon that the other player will have to guess</>,
    <>During his turn, a player can ask for a yes/no question or make a guess.</>,
    <>Turn the pokémon cards that don't match the hints.</>
  ];
  return (
    <div className='info-popup' onClick={() => props.setShowInfo(false)}>
      <div className='info-content' onClick={e => e.stopPropagation()}>
        <h2>Pokémon Guess</h2>
        <div style={{display: 'flex', alignItems: 'center', marginTop: '10px'}}>
          <div style={{visibility: page === 0 ? 'hidden' : 'visible'}} onClick={() => setPage(p => Math.max(p-1, 0))}>{"<"}</div>
          <div style={{flex: 1, margin: '0 10px'}}>{pages[page]}</div>
          <div style={{visibility: page === 3 ? 'hidden' : 'visible'}} onClick={() => setPage(p => Math.min(p+1, 3))}>{">"}</div>
        </div>
        <Button color="#abababff" text="Close" onClick={() => props.setShowInfo(false)} style={{marginTop: '20px'}} />
      </div>
    </div>
  );
}

function Header(props) {
  const [showInfo, setShowInfo] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const isBasePath = location.pathname === '/' || location.pathname.startsWith('/join/');
  return <>
    {showInfo && <InfoPopup setShowInfo={setShowInfo} />}
    <header className="App-header">
      <div>Pic Tale</div>
    </header>
  </>;
}

function Redirecting(props) {
  const code = useParams().code || "";
  const navigate = useNavigate();
  useEffect(() => {
    try {
      console.log(code)
      if(code) {
        props.setCode(code);
        props.setSelected("join");
        navigate('/room');
      }
    } catch (error) {
      console.error("Failed to join game: ", error);
    }
    navigate('/');
  }, []);
  return <div className='loading'><Spinner dark={true}/></div>;
}


function App() {
  const [restart, setRestart] = useState(false);
  const [code, setCode] = useState("");
  const [selected, setSelected] = useState(null);
  const [visibility, setVisibility] = useState(true);
  const [name, setName] = useState("");
  const [scores, setScores] = useState([]);
  const onRestart = () => setRestart(r => !r);

  const navigate = (dest, navigate) => {
    setVisibility(false);
    setTimeout(() => {
      navigate(dest);
      setTimeout(() => setVisibility(true), 30);
    }, 500);
  };
  const pageStyle = {
    opacity: visibility ? 1 : 0,
    transition: 'opacity 0.5s'
  };
  
  return (
    <div className="App">
      <BrowserRouter>
        <Header onRestart={onRestart} navigate={navigate} />
        <Routes>
          <Route path="/" element={ 
            <Home style={pageStyle}
                  code={code} setCode={setCode} name={name} setName={setName}
                  navigate={navigate}
                  selected={selected} setSelected={setSelected} />
          }/>
          <Route path="/room" element={ 
            <Room style={pageStyle}
                  code={code} setCode={setCode} name={name}
                  navigate={navigate} setScores={setScores}
                  selected={selected} setSelected={setSelected} />
          }/>
          <Route path="/join/:code" element={ 
            <Redirecting  style={pageStyle}
                          setCode={setCode} navigate={navigate}
                          setSelected={setSelected} />
          }/>
          <Route path="/choosing" element={
            <Choosing restart={restart} style={pageStyle} navigate={navigate} setScores={setScores} />
          }/>
          <Route path="/results" element={
            <Results scores={scores} style={pageStyle} navigate={navigate} page />
          }/>
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;
