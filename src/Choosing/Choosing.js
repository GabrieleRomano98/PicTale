import { useEffect, useState } from 'react';
import { Carousel } from 'react-bootstrap';
import imagesUrls from '../images';
import { Button, Spinner } from '../MyLib';
import api from '../api';
import "./Choosing.css";
import { useNavigate } from 'react-router-dom';

function ResultsCard(props) {
  const resultStyle = props.result.isSolution ? { borderColor: 'var(--light-green)' } : {};
  const zeroPoints = props.result.isSolution && props.result.guesses.length===props.result.playersN-1;
  const ownerPoints = zeroPoints ? 0 : props.result.guesses.length;
  return (<div className='card turn-results' style={resultStyle}>
    <div className='owner'>{props.result.name} +{ownerPoints}</div>
    {props.result.guesses.map(player => <div>{player}{props.result.isSolution && "+2"}</div>)}
  </div>);
}

function Hint(props) {
  const hintText = () => {
    switch(props.state) {
      case "choosing":
        if(props.yourTurn) {
          return "Pick a card and write a caption"
        } else {
          return `Waiting for ${props.turn} to choose a card...`
        }
      case "picking":
        if(props.yourTurn) {
          return "Wait for other players to pick a card"
        } else {
          return "Pick a card that fits the caption"
        }
      case "guessing":
        if(props.yourTurn) {
          return "Wait for other players to guess"
        } else {
          return `Guess the card ${props.turn} chose`
        }
    }
  };
  return <div className='hint'>{hintText()}</div>;
}

function CardsCarousel(props) {
  const cardsStyle = (card) => ({
    backgroundImage: `url(${imagesUrls[card]})`,
    borderColor: props.isPicked ? 'var(--light-green)' : 'white'
  });
  const onSelect = selected => props.setSelected(selected);
  return (
    <div style={{ position: 'relative' }}>
      <Spinner waiting={!props.imgLoaded} dark={true} style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', zIndex: 2 }} />
      <Carousel interval={null} indicators={true} controls={true} onSelect={onSelect} activeIndex={props.selected}>
        {props.cards?.map((card, index) => (
          <Carousel.Item key={index}>
            <div className='card-container'>
              <div className="card" style={cardsStyle(card)}></div>
              {props.results && <ResultsCard result={props.results.find(r => r.card === card)} />}
            </div>
          </Carousel.Item>
        ))}
      </Carousel>
    </div>
  );
}

function Choosing(props) {
  const [turn, setTurn] = useState();
  const [yourTurn, setYourTurn] = useState(false);
  const [caption, setCaption] = useState("");
  const [state, setState] = useState();
  const [cards, setCards] = useState([]);
  const [pickedCard, setPickedCard] = useState();
  const [selectedCard, setSelectedCard] = useState(0);
  const [results, setResults] = useState([]);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [choosing, setchoosing] = useState(false);

  const navigate = useNavigate();

  const updateData = data => {
    setTurn(data.turn);
    setYourTurn(data.yourTurn);
    setState(data.state);
    setCards(data.cards);
    setCaption(data.caption);
    setPickedCard(data.pickedCard);
    setSelectedCard(0);
    loadImage(data.cards[0]);
    setResults(data.results);
    props.setScores(data.scores);
  };
  
  useEffect(() => {
    api.getTurnInfo().then(result => {
      console.log("Fetched turn info:", result);
      updateData(result.data.data);
    });
    const eventSource = api.setEventSource((event) => {
      console.log(event)
      if(event.type === 'turn_ended') {
        props.navigate('/results', navigate);
        return;
      }
      setchoosing(false);
      api.getTurnInfo().then(result => {
        props.navigate(null, _ => undefined);
        setTimeout(() => updateData(result.data.data), 500);
      });
    });
    return () => {
      eventSource.close();
    };
  }, []);

  const loadImage = image => {
    setImgLoaded(false);
    const img = new Image();
      img.src = imagesUrls[image];
      img.onload = () => {
        setImgLoaded(true);
      };
      img.onerror = () => {
        setImgLoaded(true);
      };
  }
  
  const confirmDisabled = (!caption || (yourTurn && state !== "choosing")) && state !== "results";

  const handleSubmit = () => {
    if(confirmDisabled) return;
    if(state === "results") {
      setchoosing(true);
      api.choseCard(null, null).then(() => {
        setchoosing(false);
        props.navigate('/results', navigate);
      });
      return;
    }
    setchoosing(true);
    api.choseCard(cards[selectedCard], caption).then(() => {
      if(state !== "choosing") {
        setchoosing(false);
        setPickedCard(cards[selectedCard]);
      }
    });
  };

  return (
    <div className="choosing" style={props.style}>
      {state!=="results" && <Hint state={state} yourTurn={yourTurn} turn={turn} />}
      {state === "choosing" ?
        yourTurn && <input type="text" className='input-code' value={caption}
                           placeholder="Caption" onChange={e => setCaption(e.target.value)}/>
        : <div className='caption'>{caption}</div>
      }
      <CardsCarousel cards={cards} isPicked={pickedCard === selectedCard} results={results}
                     selected={selectedCard} setSelected={setSelectedCard} imgLoaded={imgLoaded} />
      {!(yourTurn ^ (state === "choosing" || state === "results")) &&
        <Button className="choose-button" text={state==="results"?"End turn":"Confirm"} disabled={confirmDisabled}
                waiting={choosing} color={['var(--green)', 'var(--dark-green)']} onClick={handleSubmit} />}
    </div>
  );
}

export default Choosing;