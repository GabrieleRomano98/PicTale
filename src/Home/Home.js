
import { Button, Alert, Spinner } from '../MyLib';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';

import './Home.css';

function Home(props) {
  const [waiting, setWaiting] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [showAlert, setShowAlert] = useState(false);

  const selectedColor = ["#295F61", "#5B9478"];
  const unselectedColor = ["#FFE4C8", "#C49F6D"];
  const startDisabled = (props.selected === null) ||
                        (props.selected === "join" && !props.code) ||
                        !props.name;
  const navigate = useNavigate();
  const handleStart = async () => {
    setWaiting(true);
    try {
      if(props.selected === "join") {
        await api.joinGame(props.code, props.name);
      } else {
        await api.createGame(props.name);
      }
      props.navigate('/room', navigate);
    } catch (error) {
      console.error("Failed to join game:", error);
      setWaiting(false);
      if(props.selected === "join"){
        setInvalid(true);
      } else {
        setShowAlert(true);
        setTimeout(() => setShowAlert(false), 3000);
      }
    }
  };
  const codeInputStyle = {
    visibility: props.selected !== "join" && "hidden",
    marginBottom: "50px"
  };
  return <div style={props.style}>
    <Alert text="Comunication error" color='#BC4002' show={showAlert} dark />
    <div className='home'>
      <Button className='home-button' text="Host game"
              onClick={() => props.setSelected("host")}
              color={props.selected === "host" ? selectedColor : unselectedColor}
              dark={props.selected === "host" ? true : false}/>
      <Button className='home-button' text="Join game"
              onClick={() => props.setSelected("join")}
              color={props.selected === "join" ? selectedColor : unselectedColor}
              dark={props.selected === "join" ? true : false} />
      <div className='home-input'>
        <div>Name</div>
        <input  type="text" className='input-code'
                value={props.name} onChange={e => props.setName(e.target.value)}
                placeholder="Your name in game"/>
      </div>
      <div className='home-input' style={codeInputStyle}>
        <div>Code</div>
        <input  type="text" className='input-code' style={{backgroundColor: invalid ? '#BC4002' : ''}}
                value={props.code} onChange={e => props.setCode(e.target.value)}
                placeholder="Receive the code from the host"/>
      </div>

      <Button text="Next" onClick={handleStart}  waiting={waiting}
              color={["var(--green)", "var(--dark-green)"]} disabled={startDisabled} dark={true} />
    </div>
  </div>;
}

export default Home;