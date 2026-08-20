import { useEffect, useState } from 'react';
import { TbCancel } from "react-icons/tb";
import { Button, Spinner, Alert } from '../MyLib';
import api from '../api';
import './Room.css';
import { useNavigate } from 'react-router-dom';

function CopyLink(props) {
  const [down, setDown] = useState(false);
  const [showAlert, setShowAlert] = useState(false);
  const handleStart = () => {
    setDown(true);
  };
  const handleEnd = () => {
    setDown(false);
  };
  const copyLink = () => {
    const url = window.location.href;
    navigator.clipboard.writeText(url.substring(0, url.length-4) + "join/" + props.code);
    setShowAlert(true);
    setTimeout(() => setShowAlert(false), 2000);
  }
  
  return <>
    <Alert text="Link copied" color='var(--green)' show={showAlert} />
    <span className='copy' style={down ? {color: '#ffde00'} : {}}
          onTouchStart={handleStart}
          onTouchEnd={handleEnd}
          onMouseDown={handleStart}
          onMouseUp={handleEnd}
          onMouseLeave={handleEnd}
          onClick={copyLink}>
      Copy link</span>
  </>;
};

function DeleteButton(props) {
  const [deleting, setDeleting] = useState(false);
  const deletePlayer = async () => {
    setDeleting(true);
    await props.deletePlayer();
  };
  return (
    <div className='delete loading' onClick={deletePlayer}>
      <Spinner waiting={deleting} />
      <TbCancel className='delete-icon' style={{ opacity: deleting ? 0 : 1 }} />
    </div>
  );
}

function Room(props) {
  const [isHost, setIsHost] = useState(false);
  const [host, setHost] = useState();
  const [players, setPlayers] = useState([]);
  const [starting, setStarting] = useState(false);
  const showPlayer = id =>
    setPlayers(v => v.map(p => p.id === id ? { ...p, show: true } : p));
  const navigate = useNavigate();
  useEffect(() => {
    api.getRoomInfo().then(result => {
      const data = result.data;
      props.setCode(data.code);
      setHost(data.host);
      setIsHost(data.isHost);
      setPlayers(data.players);
      data.players.forEach((p, i) => {
        setTimeout(() => {
          showPlayer(p.id);
        }, (i+1) * 500);
      });
      props.setScores(data.scores);
    });
    const eventSource = api.setEventSource((data) => {
      console.log("Received event:", data);
      if (data.type === 'game_started') {
        console.log('Game started! Navigating to choosing...');
        props.navigate('/choosing', navigate);
      }
      else if (data.type === 'player_joined') {
        addPlayer(data.data.playerName);
      }
    });
    return () => {
      eventSource.close();
    };
  }, []);
  const hostStyle = {
    opacity: host ? 1 : 0,
    borderColor: host ? '#000' : '#0000'
  }
  const playerStyle = (show, i) => ({
    borderTopStyle: !i ? 'solid' : 'none',
    opacity: show ? 1 : 0,
    maxHeight: show ? '60px' : '0px',
    zIndex: show ? 1 : -1
  });
  const addPlayer = (name) => {
    const newPlayer = { id: players.length, name: name, show: false };
    setPlayers([...players, newPlayer]);
    setTimeout(() => {
      showPlayer(newPlayer.id);
    }, 10);
  };
  const deletePlayer = async i => {
    await api.deletePlayer(i);
    setPlayers(v => v.map(p => p.id === i ? { ...p, show: false } : p));
  }
  const startGame = () => {
    setStarting(true);
    api.startGame().then(() => {
      props.navigate('/choosing', navigate);
    }).catch(error => {
      console.error("Failed to start game:", error);
      setStarting(false);
    });
  }
  return (
    <div className="room-container" style={props.style}>
      <div>
        <div className='room'>
          <div className='loading'>
            <div className='host' style={hostStyle}>{host??"."}</div>
            <Spinner waiting={!host} />
          </div>
          {players.map((player, i) =>
            <div key={i} style={playerStyle(player.show, i)} className='player'>
              <div></div>{player.name}
              {isHost ?
                <DeleteButton i={player.id} deletePlayer={() => deletePlayer(player.id)} />
              : <div></div>}
            </div>
          )}
        </div>
        <CopyLink code={props.code} />
      </div>
      {isHost && <Button color={["var(--green)", "var(--dark-green)"]}
                         text="Start game" onClick={startGame} waiting={starting}
                         disabled={!players.length} />
      }
    </div>
  );
}

export default Room;